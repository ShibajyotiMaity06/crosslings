# Crosslings test log

## Prompt 0 · Plan

Copied the ten-page guide and standing project rules. Reviewed the Markdown, checked the free infrastructure limits and recorded assumptions in PLAN.md. No game code at this checkpoint.

## Prompt 1 · Bridge

Added a QR-linked room, two-stroke edge matching, a synchronized walking sphere, sensor opt-in, manual lift, 5-second warning, 20-second visibility grace, wake lock request and reconnect logic. The test route is `/?lab=bridge`.

- Four automated rule tests passed, including all 16 edge combinations and delayed settlement before, at and after the midpoint.
- Two isolated headless Chrome sessions (390×844 and 740×360 CSS pixels) completed 20 consecutive crossings on local Workers emulation. A right-to-top swipe joined them. The warning was cancelled and then allowed to break the link. Measured button-to-arrival times were 2281–2311 ms.
- The second browser opened the same URL encoded in the QR. Camera scanning, touch across bezels, accelerometers, real iOS backgrounding and perceived continuity remain unverified.

On two phones, open the test route over HTTPS, scan the QR on the other device and swipe from one screen onto the other. Tap Walk across 20 times, alternating devices. Repeat after rotating one phone. Try Raise bridge, lower it before five seconds, then let it break. Try motion both enabled and refused. Switch apps during a trip, return within 20 seconds, then repeat for longer. Check that the traveller is on only one side.
