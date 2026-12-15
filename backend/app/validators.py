import ipaddress
import re
import dns.reversename
from fastapi import HTTPException, status

DOMAIN_LABEL_RE = re.compile(r"^[a-zA-Z0-9_](?:[a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?$")

ALLOWED_PUBLIC_RESOLVERS = {
    "8.8.8.8",
    "8.8.4.4",
    "1.1.1.1",
    "1.0.0.1",
    "9.9.9.9",
    "149.112.112.112",
    "208.67.222.222",
    "208.67.220.220",
}


class DomainValidationError(ValueError):
    """Raised when a user-supplied domain or IP target is invalid or disallowed."""


def _is_public_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        ip_obj.is_global
        and not ip_obj.is_private
        and not ip_obj.is_loopback
        and not ip_obj.is_link_local
        and not ip_obj.is_multicast
        and not ip_obj.is_reserved
        and not ip_obj.is_unspecified
    )


def validate_domain(raw_domain: str, record_type: str = "A") -> str:
    """Validate and normalize a domain name (or public IP for PTR lookups)."""
    cleaned = (raw_domain or "").strip().rstrip(".").lower()
    if not cleaned:
        raise DomainValidationError("Domain name cannot be empty.")
    if len(cleaned) > 253:
        raise DomainValidationError("Domain name exceeds maximum length of 253 characters.")
    if any(ch in cleaned for ch in (" ", "/", "\\", ":", "@", "?", "#", "\t", "\n")):
        # Allow colons only if IPv6 address for PTR
        if record_type == "PTR":
            try:
                ip_obj = ipaddress.ip_address(cleaned)
                if not _is_public_ip(ip_obj):
                    raise DomainValidationError(
                        "Private, loopback, or internal IP addresses are not permitted."
                    )
                return str(dns.reversename.from_address(cleaned)).rstrip(".")
            except ValueError:
                pass
        raise DomainValidationError("Domain name contains invalid characters.")

    # Check if user passed an IP address
    try:
        ip_obj = ipaddress.ip_address(cleaned)
        if record_type == "PTR":
            if not _is_public_ip(ip_obj):
                raise DomainValidationError(
                    "Private, loopback, or internal IP addresses are not permitted."
                )
            return str(dns.reversename.from_address(cleaned)).rstrip(".")
        raise DomainValidationError("Please enter a domain name rather than an IP address.")
    except ValueError:
        pass

    # Reject local/internal TLDs to prevent internal network probing
    blocked_suffixes = (".local", ".internal", ".localhost", ".lan", ".home", ".arpa")
    if record_type != "PTR" and (cleaned == "localhost" or cleaned.endswith(blocked_suffixes)):
        raise DomainValidationError(
            "Internal or reserved local domain names are not permitted."
        )
    if cleaned == "localhost":
        raise DomainValidationError("Internal or reserved local domain names are not permitted.")

    labels = cleaned.split(".")
    if len(labels) < 2:
        raise DomainValidationError("Domain must include a valid top-level domain (e.g., example.com).")

    for label in labels:
        if not DOMAIN_LABEL_RE.match(label):
            raise DomainValidationError(f"Invalid domain label: '{label}'.")

    return cleaned


def validate_resolver_ip(resolver_ip: str) -> str:
    """Ensure the configured DNS resolver is a valid public IP address."""
    cleaned = (resolver_ip or "").strip()
    if cleaned in ALLOWED_PUBLIC_RESOLVERS:
        return cleaned
    try:
        ip_obj = ipaddress.ip_address(cleaned)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid DNS resolver IP address: '{cleaned}'.",
        ) from exc

    if not _is_public_ip(ip_obj):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Private, loopback, or internal resolver IPs are not allowed.",
        )
    return str(ip_obj)
