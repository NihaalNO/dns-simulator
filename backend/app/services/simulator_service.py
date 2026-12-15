import uuid
from datetime import datetime, timezone
from typing import List

from app.schemas import (
    FailureScenario,
    FailureSimulationResponse,
    RecordType,
    ResolutionMode,
    SimulateResponse,
    SimulationStep,
)
from app.services.storage_service import storage_service
from app.validators import DomainValidationError, validate_domain

TLD_SERVERS = {
    "com": "a.gtld-servers.net (192.5.6.30)",
    "net": "a.gtld-servers.net (192.5.6.30)",
    "org": "a0.org.afilias-nst.info (199.19.56.1)",
    "io": "a0.nic.io (65.22.160.17)",
    "dev": "ns-tld1.charlestonroadregistry.com",
    "ai": "v0n0.nic.ai",
    "edu": "a.edu-servers.net",
    "gov": "a.gov-servers.net",
}


class SimulatorService:
    def simulate_resolution(
        self,
        *,
        domain: str,
        record_type: RecordType = RecordType.A,
        mode: ResolutionMode = ResolutionMode.RECURSIVE,
        user_id: str | None = None,
    ) -> SimulateResponse:
        try:
            clean_domain = validate_domain(domain, record_type.value)
        except DomainValidationError:
            clean_domain = (domain or "example.com").strip().lower() or "example.com"

        tld = clean_domain.split(".")[-1] if "." in clean_domain else "com"
        tld_server = TLD_SERVERS.get(tld, f"ns1.nic.{tld}")
        auth_ns = f"ns1.{clean_domain}"
        sample_answer = (
            "93.184.216.34"
            if record_type == RecordType.A
            else "2606:2800:220:1:248:1893:25c8:1946"
            if record_type == RecordType.AAAA
            else f"{record_type.value} record for {clean_domain}"
        )

        if mode == ResolutionMode.RECURSIVE:
            steps: List[SimulationStep] = [
                SimulationStep(
                    step_number=1,
                    source_node="client",
                    target_node="resolver",
                    source_label="Client / Browser",
                    target_label="Recursive DNS Resolver",
                    message_type="DNS Standard Query (RD=1)",
                    dns_flags="RD=1 (Recursion Desired)",
                    query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                    server_response="Cache miss — resolver initiates iterative delegation chain",
                    simulated_latency_ms=4.2,
                    status="success",
                    explanation=(
                        "Your browser asks the configured Recursive Resolver (e.g., 8.8.8.8) to fully resolve "
                        f"{clean_domain}. The browser does NOT contact Root, TLD, or Authoritative servers directly."
                    ),
                ),
                SimulationStep(
                    step_number=2,
                    source_node="resolver",
                    target_node="root",
                    source_label="Recursive DNS Resolver",
                    target_label="Root DNS Server",
                    message_type="Iterative Query (RD=0)",
                    dns_flags="RD=0 (Iterative)",
                    query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                    server_response="Checking root zone hints for TLD delegation",
                    simulated_latency_ms=14.5,
                    status="success",
                    explanation=(
                        "With a cache miss, the Recursive Resolver queries a Root DNS Server "
                        "(e.g., a.root-servers.net) to learn which nameservers manage the "
                        f"'.{tld}' top-level domain."
                    ),
                ),
                SimulationStep(
                    step_number=3,
                    source_node="root",
                    target_node="resolver",
                    source_label="Root DNS Server",
                    target_label="Recursive DNS Resolver",
                    message_type="DNS Referral Response",
                    dns_flags="QR=1, AA=0 (Non-Authoritative Referral)",
                    query_or_response=f"Referral: .{tld} NS -> {tld_server}",
                    server_response=f"Delegation to .{tld} TLD nameserver",
                    simulated_latency_ms=11.8,
                    status="referral",
                    explanation=(
                        f"The Root Server does not know {clean_domain}'s IP, so it returns a referral "
                        f"pointing the resolver to the .{tld} TLD nameserver."
                    ),
                ),
                SimulationStep(
                    step_number=4,
                    source_node="resolver",
                    target_node="tld",
                    source_label="Recursive DNS Resolver",
                    target_label=f"TLD DNS Server (.{tld})",
                    message_type="Iterative Query (RD=0)",
                    dns_flags="RD=0 (Iterative)",
                    query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                    server_response=f"Looking up authoritative NS records for {clean_domain}",
                    simulated_latency_ms=16.0,
                    status="success",
                    explanation=(
                        f"The Recursive Resolver now queries the .{tld} TLD server ({tld_server}) "
                        f"for {clean_domain}."
                    ),
                ),
                SimulationStep(
                    step_number=5,
                    source_node="tld",
                    target_node="resolver",
                    source_label=f"TLD DNS Server (.{tld})",
                    target_label="Recursive DNS Resolver",
                    message_type="DNS Referral Response",
                    dns_flags="QR=1, AA=0 (Authoritative NS Referral)",
                    query_or_response=f"Referral: {clean_domain} NS -> {auth_ns}",
                    server_response=f"Delegation to {auth_ns}",
                    simulated_latency_ms=12.4,
                    status="referral",
                    explanation=(
                        f"The TLD Server replies with the authoritative nameserver ({auth_ns}) "
                        f"registered for {clean_domain}."
                    ),
                ),
                SimulationStep(
                    step_number=6,
                    source_node="resolver",
                    target_node="authoritative",
                    source_label="Recursive DNS Resolver",
                    target_label="Authoritative DNS Server",
                    message_type="Iterative Query (RD=0)",
                    dns_flags="RD=0 (Iterative)",
                    query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                    server_response="Zone lookup matched record",
                    simulated_latency_ms=18.3,
                    status="success",
                    explanation=(
                        f"The Recursive Resolver queries {auth_ns}, which holds the authoritative DNS zone "
                        f"for {clean_domain}."
                    ),
                ),
                SimulationStep(
                    step_number=7,
                    source_node="authoritative",
                    target_node="resolver",
                    source_label="Authoritative DNS Server",
                    target_label="Recursive DNS Resolver",
                    message_type="Authoritative Answer (AA=1)",
                    dns_flags="QR=1, AA=1, RCODE=NOERROR",
                    query_or_response=f"Answer: {clean_domain} {record_type.value} {sample_answer} (TTL 300s)",
                    server_response=f"Authoritative {record_type.value} record returned & cached",
                    simulated_latency_ms=15.1,
                    status="resolved",
                    explanation=(
                        f"The Authoritative Server returns the official {record_type.value} answer with AA=1. "
                        "The Recursive Resolver caches it for the TTL duration."
                    ),
                ),
                SimulationStep(
                    step_number=8,
                    source_node="resolver",
                    target_node="client",
                    source_label="Recursive DNS Resolver",
                    target_label="Client / Browser",
                    message_type="Final DNS Response",
                    dns_flags="QR=1, RA=1, RCODE=NOERROR",
                    query_or_response=f"Final Answer: {sample_answer}",
                    server_response="Delivered to browser; ready for TCP/TLS connection",
                    simulated_latency_ms=3.5,
                    status="resolved",
                    explanation=(
                        "The Recursive Resolver sends the final resolved answer back to your browser, "
                        "which can now open a connection to the target server."
                    ),
                ),
                SimulationStep(
                    step_number=9,
                    source_node="client",
                    target_node="final_ip",
                    source_label="Client / Browser",
                    target_label="Final IP Address Response",
                    message_type="Resolution Complete",
                    dns_flags="RESOLVED",
                    query_or_response=f"{clean_domain} -> {sample_answer}",
                    server_response="Browser caches IP and initiates HTTPS/TLS handshake",
                    simulated_latency_ms=1.0,
                    status="resolved",
                    explanation=(
                        f"DNS resolution for {clean_domain} ({record_type.value}) is complete."
                    ),
                ),
            ]
        else:
            # Iterative mode: demonstrates an iterative querier following referrals step-by-step
            steps = [
                SimulationStep(
                    step_number=1,
                    source_node="client",
                    target_node="resolver",
                    source_label="Client / Browser",
                    target_label="Local Stub / Iterative Querier",
                    message_type="Lookup Request (Iterative Demo)",
                    dns_flags="RD=0 (Iterative Demonstration)",
                    query_or_response=f"Resolve {clean_domain} IN {record_type.value}",
                    server_response="Demonstrating how an iterative querier follows referrals directly",
                    simulated_latency_ms=2.5,
                    status="success",
                    explanation=(
                        "In iterative mode, the querier sets RD=0 (Recursion Not Desired) and follows "
                        "each referral response itself rather than delegating the entire chain."
                    ),
                ),
                SimulationStep(
                    step_number=2,
                    source_node="resolver",
                    target_node="root",
                    source_label="Iterative Querier",
                    target_label="Root DNS Server",
                    message_type="Iterative Query (RD=0)",
                    dns_flags="RD=0",
                    query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                    server_response=f"Referral to .{tld} TLD server ({tld_server})",
                    simulated_latency_ms=15.2,
                    status="referral",
                    explanation=(
                        "The Root Server returns a referral (not the final answer) pointing to the "
                        f".{tld} TLD nameserver."
                    ),
                ),
                SimulationStep(
                    step_number=3,
                    source_node="resolver",
                    target_node="tld",
                    source_label="Iterative Querier",
                    target_label=f"TLD DNS Server (.{tld})",
                    message_type="Iterative Query (RD=0)",
                    dns_flags="RD=0",
                    query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                    server_response=f"Referral to Authoritative NS ({auth_ns})",
                    simulated_latency_ms=19.4,
                    status="referral",
                    explanation=(
                        f"Following the Root referral, the querier asks the .{tld} TLD server and receives "
                        f"a referral to {auth_ns}."
                    ),
                ),
                SimulationStep(
                    step_number=4,
                    source_node="resolver",
                    target_node="authoritative",
                    source_label="Iterative Querier",
                    target_label="Authoritative DNS Server",
                    message_type="Iterative Query (RD=0)",
                    dns_flags="RD=0",
                    query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                    server_response=f"Authoritative Answer: {sample_answer}",
                    simulated_latency_ms=22.1,
                    status="resolved",
                    explanation=(
                        f"The querier contacts {auth_ns} directly and receives the authoritative "
                        f"{record_type.value} record."
                    ),
                ),
                SimulationStep(
                    step_number=5,
                    source_node="resolver",
                    target_node="client",
                    source_label="Iterative Querier",
                    target_label="Client / Browser",
                    message_type="Final DNS Response",
                    dns_flags="QR=1, RCODE=NOERROR",
                    query_or_response=f"Final Answer: {sample_answer}",
                    server_response="Delivered to browser",
                    simulated_latency_ms=3.0,
                    status="resolved",
                    explanation="The resolved record is handed back to the application.",
                ),
                SimulationStep(
                    step_number=6,
                    source_node="client",
                    target_node="final_ip",
                    source_label="Client / Browser",
                    target_label="Final IP Address Response",
                    message_type="Resolution Complete",
                    dns_flags="RESOLVED",
                    query_or_response=f"{clean_domain} -> {sample_answer}",
                    server_response="Ready for application connection",
                    simulated_latency_ms=1.0,
                    status="resolved",
                    explanation=f"Iterative resolution demonstration complete for {clean_domain}.",
                ),
            ]

        total_latency = round(sum(s.simulated_latency_ms for s in steps), 2)
        session_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)

        response = SimulateResponse(
            session_id=session_id,
            domain=clean_domain,
            record_type=record_type,
            mode=mode,
            source_type="simulated",
            disclaimer=(
                "Educational Protocol Simulation: Latency values and referral hops illustrate standard "
                "DNS protocol behavior and are separate from live DNS measurements."
            ),
            total_simulated_latency_ms=total_latency,
            steps=steps,
            created_at=now,
        )

        storage_service.record_simulation(
            user_id=user_id,
            session_id=session_id,
            domain=clean_domain,
            resolution_mode=mode.value,
            simulation_data=response.model_dump(mode="json"),
        )
        storage_service.record_query(
            user_id=user_id,
            domain=clean_domain,
            record_type=record_type.value,
            resolved_value=sample_answer,
            response_status="NOERROR",
            latency_ms=total_latency,
            cache_status="N/A",
            source_type="simulated",
            resolver_used=f"Simulator ({mode.value})",
        )
        return response

    def simulate_failure(
        self,
        *,
        domain: str,
        scenario: FailureScenario,
        record_type: RecordType = RecordType.A,
        user_id: str | None = None,
    ) -> FailureSimulationResponse:
        clean_domain = (domain or "example.com").strip().lower() or "example.com"
        now = datetime.now(timezone.utc)

        scenarios = {
            FailureScenario.DNS_TIMEOUT: {
                "status": "TIMEOUT",
                "title": "DNS Query Timeout",
                "summary": f"The recursive resolver did not receive a timely response for {clean_domain}.",
                "why": (
                    "UDP port 53 packets were dropped due to network congestion, firewall filtering, "
                    "or an unresponsive authoritative nameserver exceeding the resolver's 5s lifetime."
                ),
                "consequence": (
                    "The browser stalls on 'Resolving host...' and eventually displays ERR_NAME_NOT_RESOLVED "
                    "or DNS_PROBE_FINISHED_BAD_CONFIG."
                ),
                "remediation": [
                    "Check firewall rules for UDP/TCP port 53.",
                    "Switch to an anycast public resolver (8.8.8.8 or 1.1.1.1).",
                    "Verify upstream authoritative nameservers are reachable from multiple networks.",
                ],
                "steps": [
                    SimulationStep(
                        step_number=1,
                        source_node="client",
                        target_node="resolver",
                        source_label="Client / Browser",
                        target_label="Recursive DNS Resolver",
                        message_type="Standard Query (RD=1)",
                        dns_flags="RD=1",
                        query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                        server_response="Forwarded to upstream authoritative server",
                        simulated_latency_ms=5.0,
                        status="success",
                        explanation="Browser sends a standard recursive query.",
                    ),
                    SimulationStep(
                        step_number=2,
                        source_node="resolver",
                        target_node="authoritative",
                        source_label="Recursive DNS Resolver",
                        target_label="Authoritative DNS Server",
                        message_type="UDP Query (No Reply)",
                        dns_flags="TIMEOUT",
                        query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                        server_response="No response received after 5000ms (2 retries exhausted)",
                        simulated_latency_ms=5000.0,
                        status="failed",
                        explanation="Authoritative server failed to respond within the timeout window.",
                    ),
                ],
            },
            FailureScenario.UNAVAILABLE_RESOLVER: {
                "status": "SERVFAIL",
                "title": "Unavailable DNS Resolver",
                "summary": "The configured recursive DNS resolver is unreachable or offline.",
                "why": (
                    "The local stub resolver cannot reach the configured nameserver IP due to a "
                    "down resolver daemon, incorrect DHCP DNS settings, or local network outage."
                ),
                "consequence": (
                    "All domain lookups fail immediately across every application on the device, "
                    "even though direct IP connectivity may still work."
                ),
                "remediation": [
                    "Verify network interface DNS settings and gateway reachability.",
                    "Configure a secondary/fallback recursive resolver.",
                    "Restart local DNS stub service (e.g., systemd-resolved or dnscache).",
                ],
                "steps": [
                    SimulationStep(
                        step_number=1,
                        source_node="client",
                        target_node="resolver",
                        source_label="Client / Browser",
                        target_label="Recursive DNS Resolver",
                        message_type="Connection Refused / Unreachable",
                        dns_flags="ICMP UNREACHABLE",
                        query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                        server_response="Resolver socket unreachable",
                        simulated_latency_ms=12.0,
                        status="failed",
                        explanation="The recursive resolver did not accept the DNS packet.",
                    ),
                ],
            },
            FailureScenario.NXDOMAIN: {
                "status": "NXDOMAIN",
                "title": "Non-Existent Domain (NXDOMAIN)",
                "summary": f"The authoritative server confirmed that '{clean_domain}' does not exist.",
                "why": (
                    "The domain name is unregistered, misspelled, or its zone has no matching label "
                    "under the parent TLD."
                ),
                "consequence": (
                    "Browser immediately shows 'This site can't be reached' / NXDOMAIN. "
                    "Negative caching (SOA minimum TTL) caches this failure temporarily."
                ),
                "remediation": [
                    "Double-check the domain spelling.",
                    "Verify domain registration status and active nameserver delegation.",
                    "Wait for negative cache TTL to expire after creating a new DNS record.",
                ],
                "steps": [
                    SimulationStep(
                        step_number=1,
                        source_node="client",
                        target_node="resolver",
                        source_label="Client / Browser",
                        target_label="Recursive DNS Resolver",
                        message_type="Standard Query (RD=1)",
                        dns_flags="RD=1",
                        query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                        server_response="Forwarded to TLD / Authoritative server",
                        simulated_latency_ms=4.0,
                        status="success",
                        explanation="Browser requests resolution.",
                    ),
                    SimulationStep(
                        step_number=2,
                        source_node="tld",
                        target_node="resolver",
                        source_label="TLD / Authoritative Server",
                        target_label="Recursive DNS Resolver",
                        message_type="NXDOMAIN Response",
                        dns_flags="QR=1, RCODE=3 (NXDOMAIN)",
                        query_or_response=f"No such domain: {clean_domain}",
                        server_response="RCODE 3 — Domain does not exist",
                        simulated_latency_ms=24.0,
                        status="failed",
                        explanation="Authoritative zone confirms the domain name does not exist.",
                    ),
                ],
            },
            FailureScenario.SERVFAIL: {
                "status": "SERVFAIL",
                "title": "Server Failure (SERVFAIL)",
                "summary": f"The DNS server encountered an internal failure resolving {clean_domain}.",
                "why": (
                    "Common causes include broken DNSSEC signatures (RRSIG mismatch or expired keys), "
                    "lame delegation, or an authoritative server returning malformed responses."
                ),
                "consequence": (
                    "Resolution aborts with RCODE=2 (SERVFAIL). Users cannot reach the site even if "
                    "the web server itself is healthy."
                ),
                "remediation": [
                    "Inspect DNSSEC DS/DNSKEY records using a DNSSEC debugger.",
                    "Verify all delegated NS records respond authoritatively (AA=1).",
                    "Check zone file syntax and serial synchronization across secondaries.",
                ],
                "steps": [
                    SimulationStep(
                        step_number=1,
                        source_node="resolver",
                        target_node="authoritative",
                        source_label="Recursive DNS Resolver",
                        target_label="Authoritative DNS Server",
                        message_type="Iterative Query + DNSSEC",
                        dns_flags="DO=1",
                        query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                        server_response="DNSSEC validation failed / Lame delegation",
                        simulated_latency_ms=31.0,
                        status="failed",
                        explanation="Resolver rejects invalid DNSSEC chain or broken zone delegation.",
                    ),
                ],
            },
            FailureScenario.EXPIRED_CACHE: {
                "status": "NOERROR",
                "title": "Expired Cache Entry (TTL = 0)",
                "summary": f"Cached record for {clean_domain} expired, forcing a full upstream lookup.",
                "why": (
                    "Once a record's Time-To-Live (TTL) reaches 0, the resolver must discard it and "
                    "re-query authoritative servers to ensure fresh IP mappings."
                ),
                "consequence": (
                    "First request after expiration experiences higher latency (cache MISS) and is "
                    "exposed to upstream network/server failures if the authoritative server is down."
                ),
                "remediation": [
                    "Choose balanced TTL values (e.g., 300s–3600s) for stability vs agility.",
                    "Use stale-while-revalidate / serve-stale policies on recursive resolvers.",
                ],
                "steps": [
                    SimulationStep(
                        step_number=1,
                        source_node="client",
                        target_node="resolver",
                        source_label="Client / Browser",
                        target_label="Recursive DNS Resolver",
                        message_type="Cache Lookup -> EXPIRED",
                        dns_flags="CACHE MISS (TTL=0)",
                        query_or_response=f"Lookup: {clean_domain}",
                        server_response="Stale entry evicted; full recursive resolution required",
                        simulated_latency_ms=68.0,
                        status="referral",
                        explanation="Cache entry expired, triggering a slower upstream resolution.",
                    ),
                ],
            },
            FailureScenario.MISCONFIGURED_DOMAIN: {
                "status": "NO_RECORDS",
                "title": "Incorrect Domain Configuration",
                "summary": f"{clean_domain} has missing or conflicting DNS records (e.g., CNAME loop or missing A record).",
                "why": (
                    "Zone administrators created a CNAME loop, pointed an A record to a private IP, "
                    "or omitted apex A/AAAA records."
                ),
                "consequence": (
                    "Resolvers either abort CNAME chasing after max hops or return NO_RECORDS / unreachable IP."
                ),
                "remediation": [
                    "Eliminate circular CNAME chains.",
                    "Ensure apex domains use A/AAAA or ALIAS/ANAME instead of standard CNAME.",
                    "Verify all public records resolve to routable public IPs.",
                ],
                "steps": [
                    SimulationStep(
                        step_number=1,
                        source_node="resolver",
                        target_node="authoritative",
                        source_label="Recursive DNS Resolver",
                        target_label="Authoritative DNS Server",
                        message_type="CNAME Chase Aborted",
                        dns_flags="LOOP / MISSING RECORD",
                        query_or_response=f"Query: {clean_domain} IN {record_type.value}",
                        server_response="Circular CNAME or missing target record detected",
                        simulated_latency_ms=29.0,
                        status="failed",
                        explanation="Resolver detected a zone configuration error.",
                    ),
                ],
            },
        }

        data = scenarios[scenario]
        storage_service.record_query(
            user_id=user_id,
            domain=clean_domain,
            record_type=record_type.value,
            resolved_value=None,
            response_status=data["status"],
            latency_ms=sum(s.simulated_latency_ms for s in data["steps"]),
            cache_status="N/A",
            source_type="simulated",
            resolver_used="Failure Simulator",
        )

        return FailureSimulationResponse(
            scenario=scenario,
            domain=clean_domain,
            record_type=record_type,
            source_type="simulated",
            response_status=data["status"],
            title=data["title"],
            summary=data["summary"],
            why_it_failed=data["why"],
            user_consequence=data["consequence"],
            remediation=data["remediation"],
            simulated_steps=data["steps"],
            timestamp=now,
        )


simulator_service = SimulatorService()
