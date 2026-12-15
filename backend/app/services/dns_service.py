import logging
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import dns.exception
import dns.resolver

from app.config import get_settings
from app.schemas import CacheCompareResponse, DNSRecordItem, LookupResponse, RecordType
from app.services.cache_service import cache_service
from app.services.storage_service import storage_service
from app.validators import DomainValidationError, validate_domain, validate_resolver_ip

logger = logging.getLogger("domainflow.dns")


def _parse_rdata(record_type: RecordType, rdata: Any, domain: str, ttl: int) -> DNSRecordItem:
    details: Dict[str, Any] = {}
    if record_type == RecordType.A:
        value = rdata.address
        details = {"ip_version": 4, "address": rdata.address}
    elif record_type == RecordType.AAAA:
        value = rdata.address
        details = {"ip_version": 6, "address": rdata.address}
    elif record_type == RecordType.CNAME:
        value = str(rdata.target).rstrip(".")
        details = {"target": value}
    elif record_type == RecordType.MX:
        exchange = str(rdata.exchange).rstrip(".")
        value = f"{rdata.preference} {exchange}"
        details = {"priority": rdata.preference, "exchange": exchange}
    elif record_type == RecordType.NS:
        value = str(rdata.target).rstrip(".")
        details = {"nameserver": value}
    elif record_type == RecordType.TXT:
        chunks = [
            part.decode("utf-8", errors="replace") if isinstance(part, bytes) else str(part)
            for part in getattr(rdata, "strings", [])
        ]
        value = "".join(chunks) if chunks else str(rdata).strip('"')
        details = {"text": value, "length": len(value)}
    elif record_type == RecordType.SOA:
        mname = str(rdata.mname).rstrip(".")
        rname = str(rdata.rname).rstrip(".")
        value = f"{mname} {rname} (serial {rdata.serial})"
        details = {
            "primary_ns": mname,
            "admin_email": rname,
            "serial": rdata.serial,
            "refresh": rdata.refresh,
            "retry": rdata.retry,
            "expire": rdata.expire,
            "minimum_ttl": rdata.minimum,
        }
    elif record_type == RecordType.PTR:
        value = str(rdata.target).rstrip(".")
        details = {"hostname": value}
    else:
        value = str(rdata)

    return DNSRecordItem(
        name=domain,
        type=record_type,
        value=value,
        ttl=ttl,
        details=details,
    )


class DNSService:
    def lookup(
        self,
        *,
        domain: str,
        record_type: RecordType = RecordType.A,
        resolver_ip: Optional[str] = None,
        bypass_cache: bool = False,
        record_history: bool = True,
        user_id: Optional[str] = None,
    ) -> LookupResponse:
        now = datetime.now(timezone.utc)
        app_settings = storage_service.get_settings(user_id=user_id)
        target_resolver = validate_resolver_ip(resolver_ip or app_settings.dns_resolver)

        try:
            normalized_domain = validate_domain(domain, record_type.value)
        except DomainValidationError as exc:
            resp = LookupResponse(
                domain=(domain or "").strip(),
                record_type=record_type,
                status="INVALID_DOMAIN",
                records=[],
                ttl=None,
                latency_ms=0.0,
                cache_status="BYPASS" if bypass_cache else "MISS",
                resolver=target_resolver,
                source_type="real",
                error_message=str(exc),
                timestamp=now,
            )
            if record_history:
                storage_service.record_query(
                    user_id=user_id,
                    domain=resp.domain or "(empty)",
                    record_type=record_type.value,
                    resolved_value=None,
                    response_status=resp.status,
                    latency_ms=resp.latency_ms,
                    cache_status=resp.cache_status,
                    source_type="real",
                    resolver_used=target_resolver,
                )
            return resp

        # Check backend cache unless bypassed
        if not bypass_cache and cache_service.enabled:
            start_cache = time.perf_counter()
            cached_records = cache_service.get(normalized_domain, record_type)
            if cached_records is not None:
                cache_latency = round((time.perf_counter() - start_cache) * 1000, 2)
                resp = LookupResponse(
                    domain=normalized_domain,
                    record_type=record_type,
                    status="NOERROR",
                    records=cached_records,
                    ttl=cached_records[0].ttl if cached_records else None,
                    latency_ms=cache_latency,
                    cache_status="HIT",
                    resolver=f"DomainFlow Cache ({target_resolver})",
                    source_type="real",
                    timestamp=now,
                )
                if record_history:
                    storage_service.record_query(
                        user_id=user_id,
                        domain=normalized_domain,
                        record_type=record_type.value,
                        resolved_value=cached_records[0].value if cached_records else None,
                        response_status="NOERROR",
                        latency_ms=cache_latency,
                        cache_status="HIT",
                        source_type="real",
                        resolver_used=target_resolver,
                    )
                return resp

        cache_status = "BYPASS" if (bypass_cache or not cache_service.enabled) else "MISS"

        resolver = dns.resolver.Resolver(configure=False)
        resolver.nameservers = [target_resolver]
        timeout = get_settings().dns_timeout_seconds
        resolver.timeout = timeout
        resolver.lifetime = timeout

        start_ns = time.perf_counter()
        records: List[DNSRecordItem] = []
        status_str = "NOERROR"
        error_msg: Optional[str] = None

        try:
            answer = resolver.resolve(normalized_domain, record_type.value)
            rrset_ttl = int(answer.rrset.ttl) if answer.rrset is not None else 60
            for rdata in answer:
                records.append(_parse_rdata(record_type, rdata, normalized_domain, rrset_ttl))

            if records and cache_service.enabled:
                cache_service.set(normalized_domain, record_type, records)

        except dns.resolver.NXDOMAIN:
            status_str = "NXDOMAIN"
            error_msg = f"Domain '{normalized_domain}' does not exist (NXDOMAIN)."
        except dns.resolver.NoAnswer:
            status_str = "NO_RECORDS"
            error_msg = f"No {record_type.value} records found for '{normalized_domain}'."
        except dns.resolver.LifetimeTimeout:
            status_str = "TIMEOUT"
            error_msg = f"DNS query to {target_resolver} timed out after {timeout}s."
        except dns.resolver.NoNameservers:
            status_str = "SERVFAIL"
            error_msg = f"All configured nameservers ({target_resolver}) failed to answer (SERVFAIL)."
        except dns.exception.DNSException as exc:
            status_str = "SERVFAIL"
            error_msg = f"DNS resolution error: {exc}"

        latency_ms = round((time.perf_counter() - start_ns) * 1000, 2)

        resp = LookupResponse(
            domain=normalized_domain,
            record_type=record_type,
            status=status_str,
            records=records,
            ttl=records[0].ttl if records else None,
            latency_ms=latency_ms,
            cache_status=cache_status,
            resolver=target_resolver,
            source_type="real",
            error_message=error_msg,
            timestamp=now,
        )

        if record_history:
            storage_service.record_query(
                user_id=user_id,
                domain=normalized_domain,
                record_type=record_type.value,
                resolved_value=records[0].value if records else None,
                response_status=status_str,
                latency_ms=latency_ms,
                cache_status=cache_status,
                source_type="real",
                resolver_used=target_resolver,
            )

        return resp

    def compare_cached_vs_uncached(
        self, domain: str, record_type: RecordType = RecordType.A, user_id: Optional[str] = None
    ) -> CacheCompareResponse:
        # 1. Uncached real lookup (populates cache if successful)
        uncached = self.lookup(
            domain=domain,
            record_type=record_type,
            bypass_cache=True,
            record_history=True,
            user_id=user_id,
        )
        # Ensure it's cached for the second step if lookup succeeded
        if uncached.records and cache_service.enabled:
            cache_service.set(uncached.domain, record_type, uncached.records)

        # 2. Cached lookup
        cached = self.lookup(
            domain=uncached.domain,
            record_type=record_type,
            bypass_cache=False,
            record_history=True,
            user_id=user_id,
        )

        saved = round(max(0.0, uncached.latency_ms - cached.latency_ms), 2)
        speedup = (
            round(uncached.latency_ms / cached.latency_ms, 1)
            if cached.latency_ms > 0
            else None
        )

        return CacheCompareResponse(
            domain=uncached.domain,
            record_type=record_type,
            uncached_lookup=uncached,
            cached_lookup=cached,
            speedup_factor=speedup,
            latency_saved_ms=saved,
        )


dns_service = DNSService()
