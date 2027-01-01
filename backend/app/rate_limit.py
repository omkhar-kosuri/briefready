"""Limits how often AI can be used, because every call costs money.

Counts live in memory only, so they start again when the server restarts.
"""

import time
from collections import defaultdict, deque
from threading import Lock


class RateLimiter:
    def __init__(self, limit: int, seconds: int):
        self.limit = limit
        self.seconds = seconds
        self.calls: dict[str, deque[float]] = defaultdict(deque)
        self.lock = Lock()  # several requests can arrive at the same moment

    def wait_time(self, who: str) -> int:
        """Count this call and return 0, or return how many seconds to wait."""
        now = time.monotonic()
        with self.lock:
            self.forget_old_calls(now)
            calls = self.calls[who]
            if len(calls) >= self.limit:
                return int(calls[0] + self.seconds - now) + 1
            calls.append(now)
            return 0

    def forget_old_calls(self, now: float) -> None:
        for who in list(self.calls):
            calls = self.calls[who]
            while calls and calls[0] <= now - self.seconds:
                calls.popleft()
            if not calls:
                del self.calls[who]
