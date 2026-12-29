# first_page

Someone reads a page of the site, installs the app from its strip, and the app opens on that same page.

| Phone | How the page gets through the install | What the person sees |
|---|---|---|
| Android | `referrer=to%3D%2Forders%2F12` on the Google Play link, handed over by Google Play | Nothing |
| iPhone | The strip copies the page's address; the app reads it once | "Allow Paste", only when a web address was copied |

```dart
final page = await firstPage(store, site: 'feeef.store', roots: const {'orders', 'shops'});
if (page != null) follow(page);
```

Call it once, before anything else writes to `store`: an empty store is how a new install is told from an update.
Anybody can write such a link, so only `roots` are followed: never list a sign-in page there.
