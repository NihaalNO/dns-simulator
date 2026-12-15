from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import patch

import dns.resolver
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.auth_service import auth_service
from app.services.cache_service import cache_service
from app.services.storage_service import storage_service

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_state():
    cache_service.clear()
    cache_service.reset_stats()
    cache_service.configure(enabled=True, clear_ttl_override=True)
    storage_service.reset_memory()
    auth_service.reset_memory()
    yield


def _make_mock_answer(items, ttl=120):
    class MockAnswer:
        def __init__(self, rdatas, rrset_ttl):
            self._rdatas = rdatas
            self.rrset = SimpleNamespace(ttl=rrset_ttl)

        def __iter__(self):
            return iter(self._rdatas)

    return MockAnswer(items, ttl)


def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["service"] == "DomainFlow API"
    assert data["persistence_mode"] in ("local_memory", "postgresql")


def test_invalid_and_internal_domains_rejected():
    res = client.get("/api/dns/lookup", params={"domain": "not a valid domain!!", "type": "A"})
    assert res.status_code == 200
    assert res.json()["status"] == "INVALID_DOMAIN"

    res_local = client.get("/api/dns/lookup", params={"domain": "localhost", "type": "A"})
    assert res_local.status_code == 200
    assert res_local.json()["status"] == "INVALID_DOMAIN"

    res_internal = client.get("/api/dns/lookup", params={"domain": "db.internal", "type": "A"})
    assert res_internal.status_code == 200
    assert res_internal.json()["status"] == "INVALID_DOMAIN"


def test_private_resolver_ip_rejected():
    res = client.get(
        "/api/dns/lookup",
        params={"domain": "example.com", "type": "A", "resolver": "127.0.0.1"},
    )
    assert res.status_code == 400

    res_priv = client.get(
        "/api/dns/lookup",
        params={"domain": "example.com", "type": "A", "resolver": "10.0.0.1"},
    )
    assert res_priv.status_code == 400


def test_dns_lookup_record_types_and_cache_hit_miss():
    mock_a = _make_mock_answer([SimpleNamespace(address="93.184.216.34")], ttl=300)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        # First call -> Cache MISS
        r1 = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "A"})
        assert r1.status_code == 200
        d1 = r1.json()
        assert d1["status"] == "NOERROR"
        assert d1["cache_status"] == "MISS"
        assert d1["records"][0]["value"] == "93.184.216.34"
        assert d1["ttl"] == 300

        # Second call -> Cache HIT
        r2 = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "A"})
        assert r2.status_code == 200
        d2 = r2.json()
        assert d2["status"] == "NOERROR"
        assert d2["cache_status"] == "HIT"
        assert d2["records"][0]["value"] == "93.184.216.34"

    # MX record parsing
    mock_mx = _make_mock_answer(
        [SimpleNamespace(preference=10, exchange="mail.example.com.")], ttl=600
    )
    with patch("dns.resolver.Resolver.resolve", return_value=mock_mx):
        r_mx = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "MX"})
        assert r_mx.status_code == 200
        assert r_mx.json()["records"][0]["value"] == "10 mail.example.com"
        assert r_mx.json()["records"][0]["details"]["priority"] == 10

    # TXT record parsing
    mock_txt = _make_mock_answer([SimpleNamespace(strings=[b"v=spf1 -all"])], ttl=300)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_txt):
        r_txt = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "TXT"})
        assert r_txt.status_code == 200
        assert r_txt.json()["records"][0]["value"] == "v=spf1 -all"


def test_cache_ttl_expiration_and_clear():
    mock_a = _make_mock_answer([SimpleNamespace(address="1.2.3.4")], ttl=60)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        client.get("/api/dns/lookup", params={"domain": "ttltest.com", "type": "A"})

    entries = client.get("/api/dns/cache").json()
    assert len(entries) == 1
    assert entries[0]["is_expired"] is False

    # Expire via API
    exp_res = client.post("/api/dns/cache/expire", json={"domain": "ttltest.com"})
    assert exp_res.status_code == 200
    assert exp_res.json()["expired_entries"] == 1

    # Next lookup should be a MISS (expired entry evicted)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        r_after = client.get("/api/dns/lookup", params={"domain": "ttltest.com", "type": "A"})
        assert r_after.json()["cache_status"] == "MISS"

    # Clear cache
    del_res = client.delete("/api/dns/cache")
    assert del_res.status_code == 200
    assert client.get("/api/dns/cache").json() == []


def test_dns_error_responses():
    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.NXDOMAIN()):
        r = client.get("/api/dns/lookup", params={"domain": "nonexistent-xyz-999.com", "type": "A"})
        assert r.status_code == 200
        assert r.json()["status"] == "NXDOMAIN"

    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.LifetimeTimeout()):
        r = client.get("/api/dns/lookup", params={"domain": "timeout-test.com", "type": "A"})
        assert r.status_code == 200
        assert r.json()["status"] == "TIMEOUT"

    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.NoNameservers()):
        r = client.get("/api/dns/lookup", params={"domain": "servfail-test.com", "type": "A"})
        assert r.status_code == 200
        assert r.json()["status"] == "SERVFAIL"


def test_simulation_recursive_vs_iterative_networking_accuracy():
    res_rec = client.post(
        "/api/dns/simulate",
        json={"domain": "github.com", "record_type": "A", "mode": "recursive"},
    )
    assert res_rec.status_code == 200
    data_rec = res_rec.json()
    assert data_rec["source_type"] == "simulated"
    assert len(data_rec["steps"]) == 9
    # In recursive mode, client must ONLY query resolver (never root/tld/authoritative directly)
    client_outbound = [s for s in data_rec["steps"] if s["source_node"] == "client"]
    assert all(s["target_node"] in ("resolver", "final_ip") for s in client_outbound)

    res_iter = client.post(
        "/api/dns/simulate",
        json={"domain": "github.com", "record_type": "A", "mode": "iterative"},
    )
    assert res_iter.status_code == 200
    assert res_iter.json()["mode"] == "iterative"
    assert len(res_iter.json()["steps"]) == 6


def test_failure_simulation_isolated():
    for scenario in [
        "dns_timeout",
        "unavailable_resolver",
        "nxdomain",
        "servfail",
        "expired_cache",
        "misconfigured_domain",
    ]:
        res = client.post(
            "/api/dns/failure-simulation",
            json={"domain": "youtube.com", "scenario": scenario, "record_type": "A"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["source_type"] == "simulated"
        assert body["scenario"] == scenario
        assert len(body["remediation"]) >= 1


def test_analytics_calculations_and_validation():
    mock_a = _make_mock_answer([SimpleNamespace(address="142.250.190.46")], ttl=300)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        client.get("/api/dns/lookup", params={"domain": "google.com", "type": "A"})
        client.get("/api/dns/lookup", params={"domain": "google.com", "type": "A"})

    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.NXDOMAIN()):
        client.get("/api/dns/lookup", params={"domain": "bad-domain-test.com", "type": "A"})

    overview = client.get("/api/analytics/overview").json()
    assert overview["total_queries"] == 3
    assert overview["successful_queries"] == 2
    assert overview["failed_queries"] == 1
    assert overview["cache_hits"] == 1
    assert overview["cache_misses"] == 2
    assert overview["cache_hit_rate_percent"] == 33.3

    dist = client.get("/api/analytics/distribution").json()
    assert len(dist["top_domains"]) == 2
    assert dist["top_domains"][0]["domain"] == "google.com"
    assert dist["top_domains"][0]["count"] == 2

    # API validation: invalid record type should 422
    bad_req = client.get("/api/dns/lookup", params={"domain": "google.com", "type": "INVALID"})
    assert bad_req.status_code == 422


def test_auth_signup_login_me_and_logout():
    # Signup
    s_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "strongpassword123",
        },
    )
    assert s_res.status_code == 201
    s_body = s_res.json()
    assert s_body["user"]["email"] == "ada@example.com"
    assert s_body["user"]["full_name"] == "Ada Lovelace"
    token = s_body["access_token"]

    # Duplicate signup returns 409
    dup_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "strongpassword123",
        },
    )
    assert dup_res.status_code == 409

    # /me with valid token
    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "ada@example.com"

    # Login with wrong password returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Login with correct password returns 200
    ok_login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "strongpassword123"},
    )
    assert ok_login.status_code == 200
    new_token = ok_login.json()["access_token"]

    # Logout invalidates token
    out_res = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {new_token}"})
    assert out_res.status_code == 200
    me_after = client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_token}"})
    assert me_after.status_code == 401
