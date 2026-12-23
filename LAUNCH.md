# Local preview and launch checks

[Watch gameplay](http://localhost:5173/about) or open [the 30-second video](public/visit/journey.mp4). The landing page contains the two-screen crossing, eight in-game scenes, a link to camp and the fitting room. It loads the video only after a tap. There is no advertising, tracking or live checkout. The title is still a working name.

## Try the wardrobe at no cost

1. Hatch a companion. Open **Settings → Support Crosslings**. Saved explorers can also open Support in the Field guide.
2. Try the three fabrics. The companion in the fitting room follows your pointer. A fitting alone leaves the save alone.
3. On the local HTTP game, choose **Try free for 28 days**. This enables six companion places and wears the selected outfit. There is no card, charge or automatic renewal. A different design can be equipped at any time during the preview.
4. Check the Field Journal. Select **Explore in 3D** from Settings and turn the camera to see the pendant. The camp, guests, journal and 3D scarf all use the same design.
5. **End preview** requires confirmation. Ending or expiring removes the wardrobe and returns the limit to three. Everyone stays. Ready eggs wait until a slot opens. A child already hatched during a membership still exists after expiry, even after a read-only visit. Retirement remains a separate permanent decision.

The local trial is a repeatable demonstration. It requires HTTP on localhost, 127.0.0.1 or the IPv6 loopback address and no payment settings. It creates no Stripe account or checkout. An unconfigured public server offers just the fitting room. Shells, traits, abilities, the raid table and all random rolls remain independent of membership. Other players see only the visible design.

## Optional Stripe sandbox for adult testers

No real money is accepted. A provider account was unavailable during this build. The tests use a generated signing secret, an in-memory SQLite database and local provider responses. The live sandbox checkpoint in the guide is still open. The implementation deliberately requires a Stripe test key, a dedicated price and a single trusted HTTPS origin. Do not put credentials in the browser, source, screenshots or chat.

For a future privately hosted test, create one monthly recurring test price with a positive amount, one unit and no trial or discounts. The test price is selected by the operator. The game has no retail price or live payment mode. Use the [Stripe testing guide](https://docs.stripe.com/testing) and [test subscription workflow](https://docs.stripe.com/billing/testing). Supply the following values only through private Worker configuration.

| Binding | Purpose |
| --- | --- |
| `STRIPE_TEST_ORIGIN` | Exact HTTPS origin of the private test game, without a trailing slash |
| `STRIPE_PRICE_ID` | Monthly test price identifier |
| `STRIPE_SECRET_KEY` | Server-side sandbox secret key |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the test event destination |

Choose an API v1 snapshot webhook destination at the game origin followed by `/api/stripe`. Use [Stripe event delivery](https://docs.stripe.com/webhooks) and [subscription events](https://docs.stripe.com/billing/subscriptions/webhooks). Subscribe to the following test events.

- `checkout.session.completed`, `checkout.session.expired`
- `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`
- `invoice.paid`, `invoice.payment_failed`, `invoice.voided`, `invoice.marked_uncollectible`

Documentation checked 23 December 2026. The Worker [pins the Stripe API version](https://docs.stripe.com/api/versioning) to `2026-12-16.endive`. It creates an [idempotent](https://docs.stripe.com/api/idempotent_requests) [hosted subscription checkout](https://docs.stripe.com/api/checkout/sessions/create) with the configured price and an opaque [metadata reference](https://docs.stripe.com/metadata). The checkout ID and reference are stored privately in D1 alongside the guarded change to the account. The game never takes a card number.

Each notification is bounded and verified over its original bytes using the [Stripe signature procedure](https://docs.stripe.com/webhooks#verify-events-are-sent-from-stripe). The Worker checks the signed timestamp in both directions. It ignores unrelated or live-mode events. After a valid event or a signed-in refresh, it [retrieves the saved session](https://docs.stripe.com/api/checkout/sessions/retrieve) with [expanded objects](https://docs.stripe.com/api/expanding_objects). Only the expected test [subscription](https://docs.stripe.com/api/subscriptions/object) in active status with the matching monthly item, a future period end and a positive [paid invoice](https://docs.stripe.com/api/invoices/object) grants access. A success URL, client-supplied price, previous payment event or claimed expiry cannot grant membership.

To test with two physical phones on the same private HTTPS origin, use disposable islands in Android Chrome and iPhone Safari. Keep the codes private and leave the bridge first.

1. Use **Prepare test checkout** and open the hosted test page on just one island. Use only test inputs from Stripe's guide. Try declining and backing out first. Revisit Support, refresh the status and confirm three places remain. Try typing the return URL directly.
2. Complete one successful sandbox payment. Confirm only that island now has six places. Change its scarf and open the journal. Pair the phones, let the companion walk across, then verify its outfit on the other screen and check that the host still has three places.
3. Leave the meetup. **Cancel Stripe test** should [expire an open session](https://docs.stripe.com/api/checkout/sessions/expire) or [cancel the subscription immediately](https://docs.stripe.com/api/subscriptions/cancel). Confirm the result in the sandbox. Reopen the game, deliver an earlier test event again and check that the wardrobe stays locked. Verify any extra companions and waiting eggs remain intact.
4. End a pending or active Stripe test before deleting the island. Keep the test service configured until all tests have ended. If connectivity fails, use **Check test status** and retry. An unfinished checkout can be resumed there. The game cannot delete provider-side test records.

## Reproducing the checks and artwork

Run `npm.cmd test`, `npm.cmd run build` and, with the local development server running, `npm.cmd run test:launch`. Chrome and WebKit use actual local saves for the wardrobe flow. The full-house layout test supplies a six-companion save only to the test browser. Account and provider tests use an in-memory database. A provider sandbox, physical device performance, real hardware permissions, moderation staffing, a privacy review for children, a name and trademark search and production monitoring remain separate launch checks.

The wrapper around the WebGL captures keeps media work out of the game. The [fabric generator](tools/atelier.mjs) draws the motifs, normals and roughness. The [score](tools/score.mjs) is original synthesized stereo audio for the video. The game has its own runtime sound. The [two-client recorder](tools/duet.mjs) records the game surfaces only. The finished film shortens the five-second pause after the bridge is raised. To recreate the media on Windows use Node 24, a free local FFmpeg with libx264 and AAC support, and the development server.

```powershell
node tools/embroidery.mjs
node tools/atelier.mjs
node tools/tour.mjs
node --import tsx tools/duet.mjs
node --import tsx tools/film.mjs
node --import tsx tools/lookbook.mjs
```

Set `FFMPEG` to the executable path when necessary. The recorder uses two new local accounts and can produce different island pairs each time. Update the landing photo description if the pair changes. The landing fonts carry their [Marcellus](public/visit/marcellus.txt) and [Manrope](public/visit/manrope.txt) licenses.
