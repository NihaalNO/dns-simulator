from fastapi import APIRouter, Depends

from app.routers.auth import get_current_user
from app.schemas import SettingsPayload, UserResponse
from app.services.cache_service import cache_service
from app.services.storage_service import storage_service
from app.validators import validate_resolver_ip

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("", response_model=SettingsPayload)
def get_app_settings(
    current_user: UserResponse = Depends(get_current_user),
) -> SettingsPayload:
    return storage_service.get_settings(user_id=current_user.id)


@router.put("", response_model=SettingsPayload)
def update_app_settings(
    payload: SettingsPayload,
    current_user: UserResponse = Depends(get_current_user),
) -> SettingsPayload:
    validated_ip = validate_resolver_ip(payload.dns_resolver)
    payload.dns_resolver = validated_ip
    cache_service.configure(
        enabled=payload.cache_enabled,
        ttl_override=payload.cache_ttl_override,
        clear_ttl_override=payload.cache_ttl_override is None,
    )
    return storage_service.update_settings(payload, user_id=current_user.id)
