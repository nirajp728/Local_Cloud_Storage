#!/bin/sh
# Example for BAY_POWER_SCRIPT. The backend calls:  bay-power.sh <storage id> <on|off>
# e.g. "nvme-2 off". Replace the echo with whatever switches the bay on your custom PCB,
# for instance a MOSFET/load switch on a BeagleY-AI GPIO line using libgpiod:
#   gpioset --chip gpiochip? <line>=1
# Exit with a non-zero code if switching failed.
echo "$(date -Is) bay $1 -> $2" >> "$(dirname "$0")/../bay-power.log"
exit 0
