// «One person, one player» in Safari's engine: two browsers with memories of their own. swiftc -O safari.swift -o /tmp/kmpr-safari && /tmp/kmpr-safari
import Cocoa
import WebKit
let base = "http://localhost:10039", run = "کیوسی" + String((0..<5).map { _ in "ابپتجدرسمن".randomElement()! })
var bad = 0
func ok(_ c: Bool, _ t: String, _ x: Any? = nil) { if !c { bad += 1 }; print(c ? "PASS" : "FAIL", t, c ? "" : "\(x ?? "")") }
@MainActor func page() -> WKWebView {
	let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent()
	let w = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844), configuration: c)
	let win = NSWindow(contentRect: w.frame, styleMask: [.borderless], backing: .buffered, defer: false)
	win.contentView = w; win.setFrameOrigin(NSPoint(x: -3000, y: 0)); win.orderFrontRegardless(); keep.append(win)
	w.customUserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"
	return w
}
@MainActor var keep: [NSWindow] = []
@MainActor func js(_ w: WKWebView, _ s: String) async -> Any? { try? await w.callAsyncJavaScript(s, contentWorld: .page) }
@MainActor func until(_ w: WKWebView, _ s: String, _ sec: Double = 20) async -> Bool {
	let end = Date().addingTimeInterval(sec)
	while Date() < end { if (await js(w, "return !!(\(s))")) as? Bool == true { return true }; try? await Task.sleep(nanoseconds: 250_000_000) }
	return false
}
@MainActor func hello(_ w: WKWebView, _ n: String) async { _ = await until(w, "document.querySelector('.gc-hello[open] input')"); _ = await js(w, "document.querySelector('.gc-hello input').value='\(n)'; document.querySelector('.gc-hello__go').click()") }
let me = "return JSON.stringify([JSON.parse(localStorage.kmpr_arcade_v1||'{}').nickname, JSON.parse(localStorage.kmpr_arcade_v1||'{}').id, window.kmprAccount?.user?.id||0])"
@MainActor func go() async {
	let a = page(), b = page()
	a.load(URLRequest(url: URL(string: base + "/games/")!)); b.load(URLRequest(url: URL(string: base + "/games/")!))
	await hello(a, run)
	ok(await until(a, "JSON.parse(localStorage.kmpr_arcade_v1).nickname==='\(run)' && !document.querySelector('.gc-hello[open]')"), "a name is taken")
	await hello(b, run)
	ok(await until(b, "document.querySelectorAll('.gc-hello [data-nick]').length===3 && document.querySelector('.gc-hello .is-me')"), "the same name is refused on the other one")
	// a window outside the screen counts as hidden, and a hidden page does not ask the server: come back to it as a person would
	print("     hidden:", (await js(a, "return document.hidden")) ?? "?")
	_ = await js(a, "window.kmprAccounts.link('show')")
	ok(await until(a, "document.querySelector('.ka-code__n')"), "the code is shown")
	let code = (await js(a, "return document.querySelector('.ka-code__n').textContent.trim()")) as? String ?? ""
	_ = await js(b, "document.querySelector('.gc-hello .is-me').click()")
	_ = await until(b, "document.querySelector('.ka-link-dlg[open] input[name=code]')")
	_ = await js(b, "document.querySelector('.ka-link-dlg input[name=code]').value='\(code)'; document.querySelector('.ka-link-dlg [type=submit]').click()")
	ok(await until(b, "document.querySelector('.ka-who')"), "the other one sees who it is", code)
	_ = await js(b, "document.querySelector('[data-yes]').click()")
	ok(await until(b, "window.kmprAccount?.user"), "and is signed in"); _ = await js(a, "Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
	ok(await until(a, "window.kmprAccount?.user"), "the first one too, by itself")
	try? await Task.sleep(nanoseconds: 1_500_000_000)
	let x = (await js(a, me)) as? String ?? "a", y = (await js(b, me)) as? String ?? "b"
	ok(x == y && x.contains(run), "one player on both", [x, y])
	// Safari's seven days: everything stored by scripts is gone, the server's cookies are there
	let c = page(); c.load(URLRequest(url: URL(string: base + "/games/")!)); let n = run + "ف"; await hello(c, n)
	_ = await until(c, "!document.querySelector('.gc-hello[open]')"); try? await Task.sleep(nanoseconds: 1_500_000_000)
	let was = (await js(c, me)) as? String ?? ""
	_ = await js(c, "localStorage.clear(); sessionStorage.clear(); location.reload()")
	try? await Task.sleep(nanoseconds: 1_500_000_000)
	ok(await until(c, "JSON.parse(localStorage.kmpr_arcade_v1||'{}').nickname==='\(n)' && !document.querySelector('.gc-hello[open]')"), "a browser that forgot is known again")
	let now = (await js(c, me)) as? String ?? "-"; ok(was == now, "as the same player", [was, now])
	print("RUN", run, bad == 0 ? "all passed" : "\(bad) FAILED"); exit(bad == 0 ? 0 : 1)
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
DispatchQueue.main.asyncAfter(deadline: .now() + 110) { print("TIMEOUT"); exit(2) }
Task { @MainActor in await go() }
app.run()
