#!/usr/bin/bash

set -eu

mkdir -p /oem/cert
cp /run/mitmproxy-cert/mitmproxy-ca-cert.cer /oem/cert/mitmproxy-ca-cert.cer

# Update the antivirus software's detection database.
mkdir -p /var/run/clamav
chown -R clamav:clamav /var/run/clamav
chmod 750 /var/run/clamav

freshclam || true
clamd &

mitmdump \
    --mode transparent \
    --listen-host 0.0.0.0 \
    --listen-port 8080 \
    --set rawtcp=false \
    -s /run/deep_packet_inspection_utility.py \
    --set confdir=/run/mitmproxy-cert &
mitmproxy_pid=$!

sleep 1
if ! kill -0 "$mitmproxy_pid" 2>/dev/null; then
    echo "mitmdump exited before the transparent listener was ready" >&2
    wait "$mitmproxy_pid"
    exit 1
fi

tap_device="${TAP:-qemu}"
master_device="${BRIDGE:-docker}"

# General iptables rules.
# These rules specify that the Public VM's ports should only accept DNS, DHCP, HTTP and HTTPS ports only.
# Any other port will automatically get blocked by the system.

iptables -w -t nat -I PREROUTING 1 -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p tcp --dport 80 \
    -j REDIRECT --to-ports 8080
iptables -w -t nat -I PREROUTING 1 -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p tcp --dport 443 \
    -j REDIRECT --to-ports 8080
iptables -w -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -w -A FORWARD -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -w -A INPUT -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p tcp --dport 8080 -j ACCEPT
iptables -w -A INPUT -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p udp --dport 53 -j ACCEPT
iptables -w -A INPUT -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p tcp --dport 53 -j ACCEPT

# Accept RDP Connections: IMPORTANT!
iptables -w -A INPUT -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p udp --dport 3389 -j ACCEPT
iptables -w -A INPUT -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p tcp --dport 3389 -j ACCEPT
iptables -w -A FORWARD -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p udp --dport 3389 -j ACCEPT
iptables -w -A FORWARD -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p tcp --dport 3389 -j ACCEPT

iptables -w -A FORWARD -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p udp --dport 53 -j ACCEPT
iptables -w -A FORWARD -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p tcp --dport 53 -j ACCEPT
iptables -w -A INPUT -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p udp --dport 67:68 -j ACCEPT
iptables -w -A FORWARD -i "${master_device}" -m physdev --physdev-in "${tap_device}" -p udp --dport 67:68 -j ACCEPT

# Reject all the other ports...
iptables -w -A INPUT -i "${master_device}" -m physdev --physdev-in "${tap_device}" -j REJECT
iptables -w -A FORWARD -i "${master_device}" -m physdev --physdev-in "${tap_device}" -j REJECT

exec /usr/bin/tini -s /run/entry.sh