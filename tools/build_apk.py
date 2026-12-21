"""Reconstruit l'APK Cote avec les nouveaux assets, aligne les entrées non compressées, signe en v2.

Usage : python3 build_apk.py original.apk assets_dir out.apk key_dir [--new-key]
"""
import hashlib, io, os, struct, sys, zipfile, datetime
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives.serialization import pkcs12

orig, assets_dir, out, key_dir = sys.argv[1:5]
DATE = (1981, 1, 1, 1, 1, 0)

# 1) Entrées : on garde l'ordre d'origine, on remplace / ajoute les assets.
src = zipfile.ZipFile(orig)
entries = []
for zi in src.infolist():
    if zi.filename.startswith("assets/"):
        continue
    entries.append((zi.filename, src.read(zi.filename), zi.compress_type))
# Tous les fichiers, sous-dossiers compris (fonts/…), chemins avec « / ».
new_assets = sorted(
    os.path.relpath(os.path.join(d, f), assets_dir).replace(os.sep, "/")
    for d, dirs, files in os.walk(assets_dir)
    for f in files
    if not f.startswith(".") and not any(part.startswith(".") for part in os.path.relpath(d, assets_dir).split(os.sep) if part != ".")
)
pos = next(i for i, e in enumerate(entries) if e[0] == "AndroidManifest.xml")
for f in reversed(new_assets):
    entries.insert(pos, ("assets/" + f, open(os.path.join(assets_dir, f), "rb").read(), zipfile.ZIP_DEFLATED))

# 2) Zip aligné (entrées « stored » sur 4 octets, comme zipalign).
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    for name, data, ctype in entries:
        zi = zipfile.ZipInfo(name, DATE)
        zi.compress_type = ctype
        zi.external_attr = 0o644 << 16
        if ctype == zipfile.ZIP_STORED:
            off = buf.tell() + 30 + len(name.encode())
            zi.extra = b"\x00" * ((4 - off % 4) % 4)
        z.writestr(zi, data)
apk = buf.getvalue()

# 3) Clé de signature. TOUJOURS la même clé, sinon Android refuse la mise à jour (et désinstaller efface les données).
#    Cherchée dans key_dir : cote-release.p12 (mot de passe : variable COTE_KEY_PASS, sinon « cotevinted »),
#    ou cote-key.pem + cote-cert.der. Aucune clé trouvée : arrêt, sauf avec --new-key (nouvelle clé = désinstallation).
os.makedirs(key_dir, exist_ok=True)
kp, cp = os.path.join(key_dir, "cote-key.pem"), os.path.join(key_dir, "cote-cert.der")
p12 = os.path.join(key_dir, "cote-release.p12")
if os.path.exists(p12):
    key, cert, _ = pkcs12.load_key_and_certificates(open(p12, "rb").read(), os.environ.get("COTE_KEY_PASS", "cotevinted").encode())
elif os.path.exists(kp):
    key = serialization.load_pem_private_key(open(kp, "rb").read(), None)
    cert = x509.load_der_x509_certificate(open(cp, "rb").read())
elif "--new-key" in sys.argv:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Niclaw Cote"), x509.NameAttribute(NameOID.COUNTRY_NAME, "FR")])
    now = datetime.datetime(2026, 11, 18)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number()).not_valid_before(now)
            .not_valid_after(now + datetime.timedelta(days=365 * 30)).sign(key, hashes.SHA256()))
    open(p12, "wb").write(
        pkcs12.serialize_key_and_certificates(b"cote", key, cert, None, serialization.BestAvailableEncryption(b"cotevinted")))
    print("ATTENTION : nouvelle clé créée dans", p12, "— l'APK ne s'installera pas par-dessus l'ancienne version.")
else:
    sys.exit("Clé introuvable : mets cote-release.p12 dans " + key_dir + " (ou ajoute --new-key pour en créer une nouvelle).")
print("Empreinte SHA-256 du certificat :", hashlib.sha256(cert.public_bytes(serialization.Encoding.DER)).hexdigest())

# 4) Signature APK v2 (algorithme 0x0103 : RSA PKCS#1 v1.5 + SHA-256).
eocd = apk.rfind(b"PK\x05\x06")
cd_size, cd_off = struct.unpack("<II", apk[eocd + 12:eocd + 20])
sections = [apk[:cd_off], apk[cd_off:cd_off + cd_size], apk[eocd:]]
chunks = []
for sec in sections:
    for i in range(0, len(sec), 1 << 20):
        c = sec[i:i + (1 << 20)]
        chunks.append(hashlib.sha256(b"\xa5" + struct.pack("<I", len(c)) + c).digest())
digest = hashlib.sha256(b"\x5a" + struct.pack("<I", len(chunks)) + b"".join(chunks)).digest()

lp = lambda b: struct.pack("<I", len(b)) + b
ALG = 0x0103
cert_der = cert.public_bytes(serialization.Encoding.DER)
signed_data = lp(lp(struct.pack("<I", ALG) + lp(digest))) + lp(lp(cert_der)) + lp(b"")
sig = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
pub = key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
signer = lp(signed_data) + lp(lp(struct.pack("<I", ALG) + lp(sig))) + lp(pub)
v2 = lp(lp(signer))
pair = struct.pack("<Q", 4 + len(v2)) + struct.pack("<I", 0x7109871A) + v2
size = len(pair) + 8 + 16
block = struct.pack("<Q", size) + pair + struct.pack("<Q", size) + b"APK Sig Block 42"

new_eocd = bytearray(sections[2])
new_eocd[16:20] = struct.pack("<I", cd_off + len(block))
open(out, "wb").write(sections[0] + block + sections[1] + bytes(new_eocd))
print("ok", out, len(sections[0] + block + sections[1] + new_eocd), "octets")
