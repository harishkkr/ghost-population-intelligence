"""Temporary QR / code-based Android phone camera pairing manager."""

from __future__ import annotations

import secrets
import socket
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket

PAIR_TTL_SECONDS = 900  # 15 minutes


def get_lan_ipv4_addresses() -> list[str]:
    """Return non-loopback IPv4 addresses on the local machine for Wi-Fi pairing."""
    ips: list[str] = []
    try:
        # Probe default outbound route without sending traffic
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            primary = s.getsockname()[0]
            if primary and not primary.startswith("127."):
                ips.append(primary)
    except OSError:
        pass

    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except OSError:
        pass

    return ips


@dataclass
class PairingSession:
    code: str
    created_at_epoch: float
    expires_at_epoch: float
    phone_ws: WebSocket | None = None
    viewer_sockets: set[WebSocket] = field(default_factory=set)

    @property
    def is_expired(self) -> bool:
        return time.time() > self.expires_at_epoch


_SESSIONS: dict[str, PairingSession] = {}


def _purge_expired() -> None:
    expired = [k for k, v in _SESSIONS.items() if v.is_expired]
    for k in expired:
        _SESSIONS.pop(k, None)


def create_pairing_session() -> dict[str, Any]:
    """Create a temporary 6-character pairing code with 15-minute expiry."""
    _purge_expired()
    code = secrets.token_hex(3).upper()
    now_ep = time.time()
    exp_ep = now_ep + PAIR_TTL_SECONDS
    _SESSIONS[code] = PairingSession(
        code=code,
        created_at_epoch=now_ep,
        expires_at_epoch=exp_ep,
    )
    return {
        "code": code,
        "expires_at": datetime.fromtimestamp(exp_ep, tz=timezone.utc).isoformat(),
        "expires_in_sec": PAIR_TTL_SECONDS,
        "lan_ips": get_lan_ipv4_addresses(),
    }


def get_pairing_session(code: str) -> PairingSession | None:
    _purge_expired()
    sess = _SESSIONS.get(code.strip().upper())
    if sess and sess.is_expired:
        _SESSIONS.pop(sess.code, None)
        return None
    return sess
