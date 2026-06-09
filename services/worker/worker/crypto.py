"""AES-256-GCM credential encryption, byte-compatible with the Node API.

Format: base64(iv).base64(authTag).base64(ciphertext)
Key: base64-decoded CREDENTIAL_ENCRYPTION_KEY (32 bytes), or a dev fallback
derived from sha256("dev-insecure-key") so worker<->API round-trips agree in dev.
"""
from __future__ import annotations

import base64
import hashlib
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from . import config

_IV_LEN = 12


def _key() -> bytes:
    raw = config.CREDENTIAL_ENCRYPTION_KEY
    if raw:
        key = base64.b64decode(raw)
        if len(key) != 32:
            raise ValueError("CREDENTIAL_ENCRYPTION_KEY must decode to 32 bytes")
        return key
    if os.environ.get("NODE_ENV") == "production":
        raise ValueError("CREDENTIAL_ENCRYPTION_KEY is required in production")
    return hashlib.sha256(b"dev-insecure-key").digest()


def encrypt_secret(plaintext: str) -> str:
    key = _key()
    iv = os.urandom(_IV_LEN)
    aes = AESGCM(key)
    ct_and_tag = aes.encrypt(iv, plaintext.encode("utf-8"), None)
    # cryptography appends the 16-byte tag to the ciphertext; Node stores it
    # separately, so split it back out to match the wire format.
    ciphertext, tag = ct_and_tag[:-16], ct_and_tag[-16:]
    return ".".join(
        base64.b64encode(b).decode() for b in (iv, tag, ciphertext)
    )


def decrypt_secret(blob: str) -> str:
    iv_b64, tag_b64, data_b64 = blob.split(".")
    iv = base64.b64decode(iv_b64)
    tag = base64.b64decode(tag_b64)
    ciphertext = base64.b64decode(data_b64)
    aes = AESGCM(_key())
    return aes.decrypt(iv, ciphertext + tag, None).decode("utf-8")
