import hashlib
import os
import shutil
from typing import Tuple, Dict, Any
from fastapi import UploadFile, HTTPException

MAX_FILE_SIZE = 50 * 1024 * 1024 # 50 MB
ALLOWED_EXTENSIONS = {
    ".pcap", ".pcapng", ".log", ".txt", ".json", ".csv",
    ".raw", ".bin", ".evtx", ".mem", ".dump", ".pdf", ".png", ".jpg"
}

def calculate_sha256(file_path: str) -> str:
    sha256_hash = hashlib.sha256()
    with open(file_path, "rb") as f:
        for byte_block in iter(lambda: f.read(65536), b""):
            sha256_hash.update(byte_block)
    return sha256_hash.hexdigest()

def sanitize_filename(filename: str) -> str:
    # Strip paths to prevent traversal
    clean_name = os.path.basename(filename)
    clean_name = "".join(c for c in clean_name if c.isalnum() or c in "._- ")
    return clean_name or "evidence_file.bin"

def save_evidence_file(upload_file: UploadFile, destination_dir: str) -> Tuple[str, str, int, str]:
    original_filename = sanitize_filename(upload_file.filename)
    ext = os.path.splitext(original_filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File extension '{ext}' not allowed in Evidence Vault. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )
        
    os.makedirs(destination_dir, exist_ok=True)
    unique_name = f"{os.urandom(8).hex()}_{original_filename}"
    file_path = os.path.join(destination_dir, unique_name)
    
    sha256_hash = hashlib.sha256()
    size = 0
    with open(file_path, "wb") as buffer:
        while chunk := upload_file.file.read(65536):
            size += len(chunk)
            if size > MAX_FILE_SIZE:
                buffer.close()
                if os.path.exists(file_path):
                    os.remove(file_path)
                raise HTTPException(status_code=400, detail=f"File exceeds maximum allowed size of {MAX_FILE_SIZE // (1024*1024)}MB.")
            sha256_hash.update(chunk)
            buffer.write(chunk)
            
    digest = sha256_hash.hexdigest()
    mime = upload_file.content_type or "application/octet-stream"
    return file_path, original_filename, size, digest

