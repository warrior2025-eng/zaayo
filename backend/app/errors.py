"""API errors with a stable `code`, so the web app can show them in any language.

Response body: {"detail": {"code": "otp_wrong", "message": "Wrong OTP (demo OTP: 1234)", "params": {}}}
"""
from fastapi import HTTPException


class ApiError(HTTPException):
    def __init__(self, status: int, code: str, message: str, **params):
        super().__init__(status, {"code": code, "message": message, "params": params})
        self.code = code


def fail(status: int, code: str, message: str, **params):
    raise ApiError(status, code, message, **params)
