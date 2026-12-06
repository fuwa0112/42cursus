"""Same TLS entry point for Compose and local verification."""
import ipaddress
import os
from pathlib import Path
import re
import subprocess
import sys

def main():
    tls = Path(os.getenv("TLS_DIR", "var/tls"))
    tls.mkdir(parents=True,exist_ok=True)
    cert,key = tls/"cert.pem",tls/"key.pem"
    host=os.getenv("TLS_HOST","localhost")
    try:
        extra="IP:"+str(ipaddress.ip_address(host))
    except ValueError:
        if not re.fullmatch(r"[a-zA-Z0-9.-]{1,253}",host):
            raise SystemExit("Invalid TLS_HOST")
        extra="DNS:"+host
    san="subjectAltName=DNS:localhost,IP:127.0.0.1,"+extra
    marker=tls/"host"
    refresh=not (cert.is_file() and key.is_file() and marker.is_file() and marker.read_text()==host)
    if not refresh:
        refresh=subprocess.run(["openssl","x509","-checkend","86400","-noout","-in",str(cert)],capture_output=True).returncode!=0
    if refresh:
        os.umask(0o077)
        subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-sha256","-nodes",
          "-days","365","-subj","/CN=Campus Run","-addext",san,"-keyout",str(key),"-out",str(cert)],
          stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
        marker.write_text(host)
    os.execv(sys.executable,[sys.executable,"-m","uvicorn","app.main:app","--host",os.getenv("BIND_HOST","0.0.0.0"),
        "--port",os.getenv("APP_PORT","8443"),"--workers","1","--no-proxy-headers","--no-access-log",
        "--ws","websockets-sansio","--ws-max-size","4096","--ssl-keyfile",str(key),"--ssl-certfile",str(cert)])

if __name__=="__main__":
    main()
