import logging
from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Dict, List, Optional, Tuple

from app.database import DNSCacheModel, db_manager
from app.schemas import CacheEntryResponse, CacheStatsResponse, DNSRecordItem, RecordType

logger = logging.getLogger("domainflow.cache")


class _InternalCacheEntry:
    def __init__(
        self,
        domain: str,
        record_type: RecordType,
        records: List[DNSRecordItem],
        ttl_seconds: int,
        created_at: datetime,
        expires_at: datetime,
    ) -> None:
        self.domain = domain
        self.record_type = record_type
        self.records = records
        self.ttl_seconds = ttl_seconds
        self.created_at = created_at
        self.expires_at = expires_at


class DNSCacheService:
    def __init__(self) -> None:
        self._lock = Lock()
        self._store: Dict[Tuple[str, RecordType], _InternalCacheEntry] = {}
        self.enabled: bool = True
        self.ttl_override: Optional[int] = None
        self.hits: int = 0
        self.misses: int = 0

    def get(self, domain: str, record_type: RecordType) -> Optional[List[DNSRecordItem]]:
        if not self.enabled:
            return None

        key = (domain.lower(), record_type)
        now = datetime.now(timezone.utc)
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                self.misses += 1
                return None
            if now >= entry.expires_at:
                # Expired entry counts as MISS and is evicted
                del self._store[key]
                self.misses += 1
                return None
            self.hits += 1
            return [rec.model_copy() for rec in entry.records]

    def set(
        self,
        domain: str,
        record_type: RecordType,
        records: List[DNSRecordItem],
    ) -> None:
        if not self.enabled or not records:
            return

        upstream_ttl = min((max(r.ttl, 1) for r in records), default=60)
        effective_ttl = self.ttl_override if self.ttl_override is not None else upstream_ttl
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(seconds=effective_ttl)
        key = (domain.lower(), record_type)

        with self._lock:
            self._store[key] = _InternalCacheEntry(
                domain=domain.lower(),
                record_type=record_type,
                records=[r.model_copy() for r in records],
                ttl_seconds=effective_ttl,
                created_at=now,
                expires_at=expires_at,
            )

        self._sync_db_upsert(domain.lower(), record_type.value, records, effective_ttl, now, expires_at)

    def _sync_db_upsert(
        self,
        domain: str,
        record_type: str,
        records: List[DNSRecordItem],
        ttl_seconds: int,
        created_at: datetime,
        expires_at: datetime,
    ) -> None:
        session = db_manager.get_session()
        if session is None:
            return
        try:
            existing = (
                session.query(DNSCacheModel)
                .filter(DNSCacheModel.domain == domain, DNSCacheModel.record_type == record_type)
                .first()
            )
            payload = {"records": [r.model_dump() for r in records]}
            if existing:
                existing.response_data = payload
                existing.ttl_seconds = ttl_seconds
                existing.expires_at = expires_at
                existing.created_at = created_at
            else:
                session.add(
                    DNSCacheModel(
                        domain=domain,
                        record_type=record_type,
                        response_data=payload,
                        ttl_seconds=ttl_seconds,
                        expires_at=expires_at,
                        created_at=created_at,
                    )
                )
            session.commit()
        except Exception as exc:
            session.rollback()
            logger.warning("Failed to sync cache entry to DB (%s).", exc)
        finally:
            session.close()

    def list_entries(self) -> List[CacheEntryResponse]:
        now = datetime.now(timezone.utc)
        with self._lock:
            entries = []
            for entry in self._store.values():
                remaining = max(0, int((entry.expires_at - now).total_seconds()))
                entries.append(
                    CacheEntryResponse(
                        domain=entry.domain,
                        record_type=entry.record_type,
                        records=entry.records,
                        ttl_seconds=entry.ttl_seconds,
                        remaining_ttl_seconds=remaining,
                        is_expired=remaining <= 0,
                        created_at=entry.created_at,
                        expires_at=entry.expires_at,
                    )
                )
            return sorted(entries, key=lambda e: e.created_at, reverse=True)

    def clear(self) -> int:
        with self._lock:
            count = len(self._store)
            self._store.clear()

        session = db_manager.get_session()
        if session is not None:
            try:
                session.query(DNSCacheModel).delete()
                session.commit()
            except Exception as exc:
                session.rollback()
                logger.warning("Failed to clear DB cache (%s).", exc)
            finally:
                session.close()
        return count

    def expire_entries(self, domain: Optional[str] = None, record_type: Optional[RecordType] = None) -> int:
        now = datetime.now(timezone.utc)
        expired_count = 0
        with self._lock:
            for key, entry in list(self._store.items()):
                if domain and key[0] != domain.lower():
                    continue
                if record_type and key[1] != record_type:
                    continue
                entry.expires_at = now - timedelta(seconds=1)
                expired_count += 1
        return expired_count

    def configure(
        self,
        *,
        enabled: Optional[bool] = None,
        ttl_override: Optional[int] = None,
        clear_ttl_override: bool = False,
    ) -> None:
        with self._lock:
            if enabled is not None:
                self.enabled = enabled
            if clear_ttl_override:
                self.ttl_override = None
            elif ttl_override is not None:
                self.ttl_override = ttl_override

    def get_stats(self) -> CacheStatsResponse:
        now = datetime.now(timezone.utc)
        with self._lock:
            total = len(self._store)
            active = sum(1 for e in self._store.values() if e.expires_at > now)
            expired = total - active
            checks = self.hits + self.misses
            hit_rate = round((self.hits / checks) * 100, 1) if checks > 0 else 0.0
            return CacheStatsResponse(
                enabled=self.enabled,
                ttl_override=self.ttl_override,
                total_entries=total,
                active_entries=active,
                expired_entries=expired,
                hits=self.hits,
                misses=self.misses,
                hit_rate_percent=hit_rate,
            )

    def reset_stats(self) -> None:
        with self._lock:
            self.hits = 0
            self.misses = 0


cache_service = DNSCacheService()
