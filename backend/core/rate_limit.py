import time
from collections import defaultdict
from core.exceptions import ApiError

_LOGIN_ATTEMPTS = defaultdict(list)


def check_login_rate_limit(ip, max_attempts=10, window_seconds=60):
    now = time.time()
    recent = [t for t in _LOGIN_ATTEMPTS[ip] if now - t < window_seconds]
    if len(recent) >= max_attempts:
        raise ApiError(429, 'Too many login attempts from this IP. Please try again after 1 minute.')
    recent.append(now)
    _LOGIN_ATTEMPTS[ip] = recent


def reset_login_rate_limit(ip):
    _LOGIN_ATTEMPTS.pop(ip, None)
