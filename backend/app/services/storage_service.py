import logging
from collections import Counter, defaultdict
from datetime import datetime, timezone
from threading import Lock
from typing import Any, Dict, List, Optional
import uuid

from fastapi import HTTPException, status
from sqlalchemy import desc

from app.config import get_settings
from app.database import (
    ApplicationSettingModel,
    DNSQueryModel,
    SimulationSessionModel,
    db_manager,
)
from app.schemas import (
    AnalyticsDistributionResponse,
    AnalyticsOverviewResponse,
    AnalyticsQueryItem,
    DomainCountItem,
    RecordType,
    RecordTypeCountItem,
    SettingsPayload,
    TimeSeriesPoint,
)

logger = logging.getLogger("domainflow.storage")


class StorageService:
    def __init__(self) -> None:
        self._lock = Lock()
        self._queries: List[Dict[str, Any]] = []
        self._simulations: List[Dict[str, Any]] = []
        self._settings_by_user: Dict[str, SettingsPayload] = {}

    def _default_settings(self) -> SettingsPayload:
        settings = get_settings()
        return SettingsPayload(
            dns_resolver=settings.default_dns_resolver,
            default_record_type=RecordType.A,
            cache_enabled=True,
            cache_ttl_override=None,
            simulation_speed_ms=900,
        )

    @property
    def persistence_mode(self) -> str:
        return "postgresql" if db_manager.connected else "local_memory"

    def reset_memory(self) -> None:
        with self._lock:
            self._queries.clear()
            self._simulations.clear()
            self._settings_by_user.clear()

    def record_query(
        self,
        *,
        user_id: Optional[str] = None,
        domain: str,
        record_type: str,
        resolved_value: Optional[str],
        response_status: str,
        latency_ms: float,
        cache_status: str,
        source_type: str,
        resolver_used: Optional[str],
    ) -> str:
        now = datetime.now(timezone.utc)
        entry_id = uuid.uuid4()
        uid_uuid = uuid.UUID(user_id) if user_id else None

        session = db_manager.get_session()
        if session is not None:
            try:
                row = DNSQueryModel(
                    id=entry_id,
                    user_id=uid_uuid,
                    domain=domain,
                    record_type=record_type,
                    resolved_value=resolved_value,
                    response_status=response_status,
                    latency_ms=latency_ms,
                    cache_status=cache_status,
                    source_type=source_type,
                    resolver_used=resolver_used,
                    created_at=now,
                )
                session.add(row)
                session.commit()
                return str(entry_id)
            except Exception as exc:
                session.rollback()
                logger.warning("Failed to persist query to DB (%s); storing in memory.", exc)
            finally:
                session.close()

        with self._lock:
            self._queries.insert(
                0,
                {
                    "id": str(entry_id),
                    "user_id": user_id,
                    "domain": domain,
                    "record_type": record_type,
                    "resolved_value": resolved_value,
                    "response_status": response_status,
                    "latency_ms": round(latency_ms, 2),
                    "cache_status": cache_status,
                    "source_type": source_type,
                    "resolver_used": resolver_used,
                    "created_at": now,
                },
            )
            if len(self._queries) > 2000:
                self._queries = self._queries[:2000]
        return str(entry_id)

    def record_simulation(
        self,
        *,
        user_id: Optional[str] = None,
        session_id: str,
        domain: str,
        resolution_mode: str,
        simulation_data: Dict[str, Any],
    ) -> None:
        now = datetime.now(timezone.utc)
        uid_uuid = uuid.UUID(user_id) if user_id else None
        session = db_manager.get_session()
        if session is not None:
            try:
                row = SimulationSessionModel(
                    id=uuid.UUID(session_id),
                    user_id=uid_uuid,
                    domain=domain,
                    resolution_mode=resolution_mode,
                    simulation_status="completed",
                    simulation_data=simulation_data,
                    created_at=now,
                )
                session.add(row)
                session.commit()
                return
            except Exception as exc:
                session.rollback()
                logger.warning("Failed to persist simulation to DB (%s); storing in memory.", exc)
            finally:
                session.close()

        with self._lock:
            self._simulations.insert(
                0,
                {
                    "id": session_id,
                    "user_id": user_id,
                    "domain": domain,
                    "resolution_mode": resolution_mode,
                    "simulation_status": "completed",
                    "simulation_data": simulation_data,
                    "created_at": now,
                },
            )
            if len(self._simulations) > 500:
                self._simulations = self._simulations[:500]

    def get_queries(
        self,
        *,
        user_id: str,
        limit: int = 50,
        source_type: Optional[str] = None,
    ) -> List[AnalyticsQueryItem]:
        session = db_manager.get_session()
        if session is not None:
            try:
                query = session.query(DNSQueryModel).filter(
                    DNSQueryModel.user_id == uuid.UUID(user_id)
                )
                if source_type:
                    query = query.filter(DNSQueryModel.source_type == source_type)
                rows = query.order_by(desc(DNSQueryModel.created_at)).limit(limit).all()
                return [
                    AnalyticsQueryItem(
                        id=str(r.id),
                        domain=r.domain,
                        record_type=r.record_type,
                        resolved_value=r.resolved_value,
                        response_status=r.response_status,
                        latency_ms=round(r.latency_ms, 2),
                        cache_status=r.cache_status,
                        source_type=r.source_type,
                        resolver_used=r.resolver_used,
                        created_at=r.created_at,
                    )
                    for r in rows
                ]
            except Exception as exc:
                logger.warning("Failed to query DB (%s); reading memory.", exc)
            finally:
                session.close()

        with self._lock:
            items = [q for q in self._queries if q.get("user_id") == user_id]
            if source_type:
                items = [q for q in items if q["source_type"] == source_type]
            return [
                AnalyticsQueryItem(**{k: v for k, v in q.items() if k != "user_id"})
                for q in items[:limit]
            ]

    def get_query_by_id(self, *, query_id: str, user_id: str) -> AnalyticsQueryItem:
        session = db_manager.get_session()
        if session is not None:
            try:
                try:
                    qid_uuid = uuid.UUID(query_id)
                except ValueError as exc:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Query record not found.",
                    ) from exc
                row = session.query(DNSQueryModel).filter(DNSQueryModel.id == qid_uuid).first()
                if not row:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Query record not found.",
                    )
                if str(row.user_id) != user_id:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="You do not have permission to access another user's query history.",
                    )
                return AnalyticsQueryItem(
                    id=str(row.id),
                    domain=row.domain,
                    record_type=row.record_type,
                    resolved_value=row.resolved_value,
                    response_status=row.response_status,
                    latency_ms=round(row.latency_ms, 2),
                    cache_status=row.cache_status,
                    source_type=row.source_type,
                    resolver_used=row.resolver_used,
                    created_at=row.created_at,
                )
            except HTTPException:
                raise
            except Exception as exc:
                logger.warning("Failed to fetch query by ID from DB (%s); checking memory.", exc)
            finally:
                session.close()

        with self._lock:
            found = next((q for q in self._queries if q["id"] == query_id), None)
            if not found:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Query record not found.",
                )
            if found.get("user_id") != user_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not have permission to access another user's query history.",
                )
            return AnalyticsQueryItem(**{k: v for k, v in found.items() if k != "user_id"})

    def get_analytics_overview(
        self, *, user_id: str, cache_hits: int, cache_misses: int
    ) -> AnalyticsOverviewResponse:
        queries = self.get_queries(user_id=user_id, limit=2000)
        total = len(queries)
        real_q = sum(1 for q in queries if q.source_type == "real")
        sim_q = sum(1 for q in queries if q.source_type == "simulated")
        success_q = sum(1 for q in queries if q.response_status == "NOERROR")
        failed_q = total - success_q
        success_rate = round((success_q / total) * 100, 1) if total > 0 else 0.0
        avg_latency = round(sum(q.latency_ms for q in queries) / total, 2) if total > 0 else 0.0

        total_cache_checks = cache_hits + cache_misses
        hit_rate = round((cache_hits / total_cache_checks) * 100, 1) if total_cache_checks > 0 else 0.0

        return AnalyticsOverviewResponse(
            total_queries=total,
            real_queries=real_q,
            simulated_queries=sim_q,
            successful_queries=success_q,
            failed_queries=failed_q,
            success_rate_percent=success_rate,
            avg_latency_ms=avg_latency,
            cache_hits=cache_hits,
            cache_misses=cache_misses,
            cache_hit_rate_percent=hit_rate,
            persistence_mode=self.persistence_mode,
        )

    def get_analytics_distribution(self, *, user_id: str) -> AnalyticsDistributionResponse:
        queries = self.get_queries(user_id=user_id, limit=2000)
        if not queries:
            return AnalyticsDistributionResponse(
                top_domains=[],
                record_types=[],
                activity_over_time=[],
            )

        domain_latencies: Dict[str, List[float]] = defaultdict(list)
        record_counter: Counter[str] = Counter()
        time_buckets: Dict[str, Dict[str, Any]] = defaultdict(
            lambda: {"total": 0, "success": 0, "failed": 0, "latencies": []}
        )

        for q in queries:
            domain_latencies[q.domain].append(q.latency_ms)
            record_counter[q.record_type] += 1
            bucket = q.created_at.astimezone(timezone.utc).strftime("%H:%M")
            time_buckets[bucket]["total"] += 1
            if q.response_status == "NOERROR":
                time_buckets[bucket]["success"] += 1
            else:
                time_buckets[bucket]["failed"] += 1
            time_buckets[bucket]["latencies"].append(q.latency_ms)

        top_domains = [
            DomainCountItem(
                domain=domain,
                count=len(lats),
                avg_latency_ms=round(sum(lats) / len(lats), 2),
            )
            for domain, lats in sorted(
                domain_latencies.items(), key=lambda kv: len(kv[1]), reverse=True
            )[:8]
        ]

        record_types = [
            RecordTypeCountItem(record_type=rtype, count=count)
            for rtype, count in record_counter.most_common()
        ]

        activity = [
            TimeSeriesPoint(
                bucket=bucket,
                total=data["total"],
                success=data["success"],
                failed=data["failed"],
                avg_latency_ms=round(sum(data["latencies"]) / len(data["latencies"]), 2),
            )
            for bucket, data in sorted(time_buckets.items())[-15:]
        ]

        return AnalyticsDistributionResponse(
            top_domains=top_domains,
            record_types=record_types,
            activity_over_time=activity,
        )

    def get_settings(self, user_id: Optional[str] = None) -> SettingsPayload:
        default = self._default_settings()
        if not user_id:
            return default

        session = db_manager.get_session()
        if session is not None:
            try:
                rows = (
                    session.query(ApplicationSettingModel)
                    .filter(ApplicationSettingModel.user_id == uuid.UUID(user_id))
                    .all()
                )
                if rows:
                    mapping = {r.setting_key: r.setting_value for r in rows}
                    return SettingsPayload(
                        dns_resolver=str(mapping.get("dns_resolver", default.dns_resolver)),
                        default_record_type=RecordType(
                            str(mapping.get("default_record_type", default.default_record_type.value))
                        ),
                        cache_enabled=bool(mapping.get("cache_enabled", default.cache_enabled)),
                        cache_ttl_override=mapping.get("cache_ttl_override", default.cache_ttl_override),
                        simulation_speed_ms=int(
                            mapping.get("simulation_speed_ms", default.simulation_speed_ms)
                        ),
                    )
            except Exception as exc:
                logger.warning("Failed to load settings from DB (%s); using in-memory settings.", exc)
            finally:
                session.close()

        with self._lock:
            return self._settings_by_user.get(user_id, default).model_copy()

    def update_settings(self, payload: SettingsPayload, user_id: str) -> SettingsPayload:
        with self._lock:
            self._settings_by_user[user_id] = payload.model_copy()

        session = db_manager.get_session()
        if session is not None:
            try:
                now = datetime.now(timezone.utc)
                uid_uuid = uuid.UUID(user_id)
                updates = {
                    "dns_resolver": payload.dns_resolver,
                    "default_record_type": payload.default_record_type.value,
                    "cache_enabled": payload.cache_enabled,
                    "cache_ttl_override": payload.cache_ttl_override,
                    "simulation_speed_ms": payload.simulation_speed_ms,
                }
                for key, val in updates.items():
                    existing = (
                        session.query(ApplicationSettingModel)
                        .filter(
                            ApplicationSettingModel.user_id == uid_uuid,
                            ApplicationSettingModel.setting_key == key,
                        )
                        .first()
                    )
                    if existing:
                        existing.setting_value = val
                        existing.updated_at = now
                    else:
                        session.add(
                            ApplicationSettingModel(
                                user_id=uid_uuid,
                                setting_key=key,
                                setting_value=val,
                                updated_at=now,
                            )
                        )
                session.commit()
            except Exception as exc:
                session.rollback()
                logger.warning("Failed to persist settings to DB (%s).", exc)
            finally:
                session.close()

        return self.get_settings(user_id)


storage_service = StorageService()
