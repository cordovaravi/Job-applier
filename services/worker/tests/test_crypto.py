"""Round-trip test for the worker's AES-256-GCM credential crypto."""
from worker.crypto import decrypt_secret, encrypt_secret


def test_round_trip():
    secret = "s3cr3t-ats-password"
    blob = encrypt_secret(secret)
    assert secret not in blob
    assert len(blob.split(".")) == 3
    assert decrypt_secret(blob) == secret


def test_unique_iv_per_call():
    a = encrypt_secret("same")
    b = encrypt_secret("same")
    assert a != b
    assert decrypt_secret(a) == decrypt_secret(b) == "same"
