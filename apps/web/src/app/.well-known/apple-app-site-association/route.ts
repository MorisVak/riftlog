import { APPLE_APP_ID } from "@/lib/store";

/**
 * Tells iPhones that `/join` belongs to the Riftlog app: a match's QR code
 * then opens the app, and the page only where the app isn't installed. Its
 * other half is `associatedDomains` in the app's app.json. Only `/join`, so
 * every other link to the site stays in the browser.
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json({
    applinks: {
      details: [{ appIDs: [APPLE_APP_ID], components: [{ "/": "/join" }] }],
    },
  });
}
