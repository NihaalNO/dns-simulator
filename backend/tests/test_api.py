from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import patch

import dns.resolver
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.auth_service import auth_service, _hash_token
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


def _create_user_and_headers(email: str = "user@example.com", name: str = "Test User") -> tuple[dict, str]:
    res = client.post(
        "/api/auth/signup",
        json={
            "full_name": name,
            "email": email,
            "password": "strongpassword123",
        },
    )
    assert res.status_code == 201
    body = res.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, body["user"]["id"]


def test_health_endpoint_remains_public():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["service"] == "DomainFlow API"
    assert data["persistence_mode"] in ("local_memory", "postgresql")


def test_unauthenticated_requests_rejected_with_401():
    protected_calls = [
        ("GET", "/api/auth/me"),
        ("POST", "/api/auth/logout"),
        ("GET", "/api/dns/lookup?domain=example.com&type=A"),
        ("POST", "/api/dns/simulate"),
        ("GET", "/api/dns/cache"),
        ("DELETE", "/api/dns/cache"),
        ("GET", "/api/dns/cache/stats"),
        ("POST", "/api/dns/cache/configure"),
        ("POST", "/api/dns/cache/expire"),
        ("POST", "/api/dns/cache/compare?domain=example.com&type=A"),
        ("POST", "/api/dns/failure-simulation"),
        ("GET", "/api/analytics/overview"),
        ("GET", "/api/analytics/queries"),
        ("GET", "/api/analytics/distribution"),
        ("GET", "/api/settings"),
        ("PUT", "/api/settings"),
    ]
    for method, url in protected_calls:
        res = client.request(method, url)
        assert res.status_code == 401, f"Expected 401 for {method} {url}, got {res.status_code}"


def test_expired_and_invalid_tokens_rejected():
    headers, _ = _create_user_and_headers("expired@example.com")
    token = headers["Authorization"].split(" ", 1)[1]

    # Invalid token
    bad_res = client.get("/api/dns/cache", headers={"Authorization": "Bearer invalid.token.value"})
    assert bad_res.status_code == 401

    # Force session expiration
    token_hash = _hash_token(token)
    auth_service._sessions_by_token_hash[token_hash]["expires_at"] = (
        datetime.now(timezone.utc) - timedelta(minutes=5)
    )
    exp_res = client.get("/api/dns/cache", headers=headers)
    assert exp_res.status_code == 401


def test_invalid_and_internal_domains_rejected():
    headers, _ = _create_user_and_headers()
    res = client.get(
        "/api/dns/lookup",
        params={"domain": "not a valid domain!!", "type": "A"},
        headers=headers,
    )
    assert res.status_code == 200
    assert res.json()["status"] == "INVALID_DOMAIN"

    res_local = client.get(
        "/api/dns/lookup",
        params={"domain": "localhost", "type": "A"},
        headers=headers,
    )
    assert res_local.status_code == 200
    assert res_local.json()["status"] == "INVALID_DOMAIN"

    res_internal = client.get(
        "/api/dns/lookup",
        params={"domain": "db.internal", "type": "A"},
        headers=headers,
    )
    assert res_internal.status_code == 200
    assert res_internal.json()["status"] == "INVALID_DOMAIN"


def test_private_resolver_ip_rejected():
    headers, _ = _create_user_and_headers()
    res = client.get(
        "/api/dns/lookup",
        params={"domain": "example.com", "type": "A", "resolver": "127.0.0.1"},
        headers=headers,
    )
    assert res.status_code == 400

    res_priv = client.get(
        "/api/dns/lookup",
        params={"domain": "example.com", "type": "A", "resolver": "10.0.0.1"},
        headers=headers,
    )
    assert res_priv.status_code == 400


def test_dns_lookup_record_types_and_cache_hit_miss():
    headers, _ = _create_user_and_headers()
    mock_a = _make_mock_answer([SimpleNamespace(address="93.184.216.34")], ttl=300)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        r1 = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "A"}, headers=headers)
        assert r1.status_code == 200
        d1 = r1.json()
        assert d1["status"] == "NOERROR"
        assert d1["cache_status"] == "MISS"
        assert d1["records"][0]["value"] == "93.184.216.34"
        assert d1["ttl"] == 300

        r2 = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "A"}, headers=headers)
        assert r2.status_code == 200
        d2 = r2.json()
        assert d2["status"] == "NOERROR"
        assert d2["cache_status"] == "HIT"
        assert d2["records"][0]["value"] == "93.184.216.34"

    mock_mx = _make_mock_answer(
        [SimpleNamespace(preference=10, exchange="mail.example.com.")], ttl=600
    )
    with patch("dns.resolver.Resolver.resolve", return_value=mock_mx):
        r_mx = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "MX"}, headers=headers)
        assert r_mx.status_code == 200
        assert r_mx.json()["records"][0]["value"] == "10 mail.example.com"
        assert r_mx.json()["records"][0]["details"]["priority"] == 10

    mock_txt = _make_mock_answer([SimpleNamespace(strings=[b"v=spf1 -all"])], ttl=300)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_txt):
        r_txt = client.get("/api/dns/lookup", params={"domain": "example.com", "type": "TXT"}, headers=headers)
        assert r_txt.status_code == 200
        assert r_txt.json()["records"][0]["value"] == "v=spf1 -all"


def test_cache_ttl_expiration_and_clear():
    headers, _ = _create_user_and_headers()
    mock_a = _make_mock_answer([SimpleNamespace(address="1.2.3.4")], ttl=60)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        client.get("/api/dns/lookup", params={"domain": "ttltest.com", "type": "A"}, headers=headers)

    entries = client.get("/api/dns/cache", headers=headers).json()
    assert len(entries) == 1
    assert entries[0]["is_expired"] is False

    exp_res = client.post("/api/dns/cache/expire", json={"domain": "ttltest.com"}, headers=headers)
    assert exp_res.status_code == 200
    assert exp_res.json()["expired_entries"] == 1

    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        r_after = client.get("/api/dns/lookup", params={"domain": "ttltest.com", "type": "A"}, headers=headers)
        assert r_after.json()["cache_status"] == "MISS"

    del_res = client.delete("/api/dns/cache", headers=headers)
    assert del_res.status_code == 200
    assert client.get("/api/dns/cache", headers=headers).json() == []


def test_dns_error_responses():
    headers, _ = _create_user_and_headers()
    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.NXDOMAIN()):
        r = client.get("/api/dns/lookup", params={"domain": "nonexistent-xyz-999.com", "type": "A"}, headers=headers)
        assert r.status_code == 200
        assert r.json()["status"] == "NXDOMAIN"

    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.LifetimeTimeout()):
        r = client.get("/api/dns/lookup", params={"domain": "timeout-test.com", "type": "A"}, headers=headers)
        assert r.status_code == 200
        assert r.json()["status"] == "TIMEOUT"

    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.NoNameservers()):
        r = client.get("/api/dns/lookup", params={"domain": "servfail-test.com", "type": "A"}, headers=headers)
        assert r.status_code == 200
        assert r.json()["status"] == "SERVFAIL"


def test_simulation_recursive_vs_iterative_networking_accuracy():
    headers, _ = _create_user_and_headers()
    res_rec = client.post(
        "/api/dns/simulate",
        json={"domain": "github.com", "record_type": "A", "mode": "recursive"},
        headers=headers,
    )
    assert res_rec.status_code == 200
    data_rec = res_rec.json()
    assert data_rec["source_type"] == "simulated"
    assert len(data_rec["steps"]) == 9
    client_outbound = [s for s in data_rec["steps"] if s["source_node"] == "client"]
    assert all(s["target_node"] in ("resolver", "final_ip") for s in client_outbound)

    res_iter = client.post(
        "/api/dns/simulate",
        json={"domain": "github.com", "record_type": "A", "mode": "iterative"},
        headers=headers,
    )
    assert res_iter.status_code == 200
    assert res_iter.json()["mode"] == "iterative"
    assert len(res_iter.json()["steps"]) == 6


def test_failure_simulation_isolated():
    headers, _ = _create_user_and_headers()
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
            headers=headers,
        )
        assert res.status_code == 200
        body = res.json()
        assert body["source_type"] == "simulated"
        assert body["scenario"] == scenario
        assert len(body["remediation"]) >= 1


def test_analytics_calculations_and_validation():
    headers, _ = _create_user_and_headers()
    mock_a = _make_mock_answer([SimpleNamespace(address="142.250.190.46")], ttl=300)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        client.get("/api/dns/lookup", params={"domain": "google.com", "type": "A"}, headers=headers)
        client.get("/api/dns/lookup", params={"domain": "google.com", "type": "A"}, headers=headers)

    with patch("dns.resolver.Resolver.resolve", side_effect=dns.resolver.NXDOMAIN()):
        client.get("/api/dns/lookup", params={"domain": "bad-domain-test.com", "type": "A"}, headers=headers)

    overview = client.get("/api/analytics/overview", headers=headers).json()
    assert overview["total_queries"] == 3
    assert overview["successful_queries"] == 2
    assert overview["failed_queries"] == 1
    assert overview["cache_hits"] == 1
    assert overview["cache_misses"] == 2
    assert overview["cache_hit_rate_percent"] == 33.3

    dist = client.get("/api/analytics/distribution", headers=headers).json()
    assert len(dist["top_domains"]) == 2
    assert dist["top_domains"][0]["domain"] == "google.com"
    assert dist["top_domains"][0]["count"] == 2

    bad_req = client.get("/api/dns/lookup", params={"domain": "google.com", "type": "INVALID"}, headers=headers)
    assert bad_req.status_code == 422


def test_user_isolation_history_and_settings_403():
    headers_a, user_a_id = _create_user_and_headers("alice@example.com", "Alice")
    headers_b, _ = _create_user_and_headers("bob@example.com", "Bob")

    mock_a = _make_mock_answer([SimpleNamespace(address="93.184.216.34")], ttl=300)
    with patch("dns.resolver.Resolver.resolve", return_value=mock_a):
        client.get("/api/dns/lookup", params={"domain": "alice-domain.com", "type": "A"}, headers=headers_a)

    # User A sees 1 query; User B sees 0 queries
    queries_a = client.get("/api/analytics/queries", headers=headers_a).json()
    assert len(queries_a) == 1
    assert queries_a[0]["domain"] == "alice-domain.com"

    queries_b = client.get("/api/analytics/queries", headers=headers_b).json()
    assert queries_b == []

    # User B requesting User A's query by ID -> 403 Forbidden
    alice_query_id = queries_a[0]["id"]
    forbidden_detail = client.get(f"/api/analytics/queries/{alice_query_id}", headers=headers_b)
    assert forbidden_detail.status_code == 403

    # User B requesting User A's history via user_id param -> 403 Forbidden
    forbidden_param = client.get(
        "/api/analytics/queries",
        params={"user_id": user_a_id},
        headers=headers_b,
    )
    assert forbidden_param.status_code == 403

    # Per-user settings isolation
    client.put(
        "/api/settings",
        json={
            "dns_resolver": "1.1.1.1",
            "default_record_type": "AAAA",
            "cache_enabled": True,
            "cache_ttl_override": 120,
            "simulation_speed_ms": 600,
        },
        headers=headers_a,
    )
    settings_b = client.get("/api/settings", headers=headers_b).json()
    assert settings_b["dns_resolver"] == "8.8.8.8"
    assert settings_b["default_record_type"] == "A"


def test_auth_signup_login_me_and_logout():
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

    dup_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "strongpassword123",
        },
    )
    assert dup_res.status_code == 409

    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "ada@example.com"

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    ok_login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "strongpassword123"},
    )
    assert ok_login.status_code == 200
    new_token = ok_login.json()["access_token"]

    out_res = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {new_token}"})
    assert out_res.status_code == 200
    me_after = client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_token}"})
    assert me_after.status_code == 401
    # Logged-out user reusing old token on protected endpoint -> 401
    dns_after = client.get(
        "/api/dns/lookup",
        params={"domain": "example.com", "type": "A"},
        headers={"Authorization": f"Bearer {new_token}"},
    )
    assert dns_after.status_code == 401


def test_cors_preflight_for_production_vercel_and_localhost():
    for origin in ("https://dns-simulator-iota.vercel.app", "http://localhost:5173"):
        for endpoint in ("/api/auth/login", "/api/auth/signup"):
            res = client.options(
                endpoint,
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "Content-Type, Authorization",
                },
            )
            assert res.status_code == 200
            assert res.headers.get("access-control-allow-origin") == origin
            assert res.headers.get("access-control-allow-credentials") == "true"
            allowed_methods = res.headers.get("access-control-allow-methods", "")
            for method in ("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"):
                assert method in allowed_methods

    # Disallowed origin must not be echoed back
    bad_res = client.options(
        "/api/auth/login",
        headers={
            "Origin": "https://unauthorized-origin.example.com",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type",
        },
    )
    assert "access-control-allow-origin" not in bad_res.headers


def test_supabase_google_oauth_signup_login_and_error_handling():
    # Unconfigured backend returns 503
    with patch("app.services.auth_service.get_settings") as mock_settings:
        mock_settings.return_value = SimpleNamespace(supabase_url="", supabase_anon_key="")
        unconf = client.post(
            "/api/auth/oauth/supabase",
            json={"access_token": "fake-supabase-jwt-token"},
        )
        assert unconf.status_code == 503

    with patch("app.services.auth_service.get_settings") as mock_settings:
        mock_settings.return_value = SimpleNamespace(
            supabase_url="https://demo.supabase.co",
            supabase_anon_key="anon-key-123",
        )

        # 1. New Google user -> creates user and returns DomainFlow token
        mock_ok = SimpleNamespace(
            status_code=200,
            json=lambda: {
                "id": "supa-uuid-1",
                "email": "google.user@gmail.com",
                "user_metadata": {"full_name": "Google User"},
            },
        )
        with patch("httpx.get", return_value=mock_ok):
            res1 = client.post(
                "/api/auth/oauth/supabase",
                json={"access_token": "valid-google-oauth-token"},
            )
            assert res1.status_code == 200
            body1 = res1.json()
            assert body1["user"]["email"] == "google.user@gmail.com"
            assert body1["user"]["full_name"] == "Google User"
            user_id_1 = body1["user"]["id"]

            # Token works on protected endpoint
            me_res = client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {body1['access_token']}"},
            )
            assert me_res.status_code == 200

        # 2. Existing Google user signs in again -> reuses same user ID (no duplicate)
        with patch("httpx.get", return_value=mock_ok):
            res2 = client.post(
                "/api/auth/oauth/supabase",
                json={"access_token": "valid-google-oauth-token-2"},
            )
            assert res2.status_code == 200
            assert res2.json()["user"]["id"] == user_id_1

        # 3. Invalid/expired Supabase token -> 401
        mock_401 = SimpleNamespace(status_code=401, json=lambda: {"error": "invalid"})
        with patch("httpx.get", return_value=mock_401):
            bad = client.post(
                "/api/auth/oauth/supabase",
                json={"access_token": "expired-google-oauth-token"},
            )
            assert bad.status_code == 401

        # 4. Missing email from Google -> 400
        mock_no_email = SimpleNamespace(
            status_code=200,
            json=lambda: {"id": "supa-uuid-2", "user_metadata": {"full_name": "No Email"}},
        )
        with patch("httpx.get", return_value=mock_no_email):
            no_email = client.post(
                "/api/auth/oauth/supabase",
                json={"access_token": "valid-token-no-email"},
            )
            assert no_email.status_code == 400
