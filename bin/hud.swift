import AppKit
import Foundation

let args = CommandLine.arguments
let title = args.count > 1 ? args[1] : "任务完成"
let body = args.count > 2 ? args[2] : ""
let durationMs = args.count > 3 ? (Int(args[3]) ?? 30000) : 30000
let soundName = args.count > 4 ? args[4] : ""

let white = NSColor.white
let ink = NSColor(calibratedRed: 0.10, green: 0.10, blue: 0.11, alpha: 1)
let mute = NSColor(calibratedRed: 0.42, green: 0.43, blue: 0.46, alpha: 1)
let line = NSColor(calibratedRed: 0.18, green: 0.67, blue: 0.38, alpha: 1)
let hairline = NSColor(calibratedRed: 0.86, green: 0.87, blue: 0.89, alpha: 1)

final class CardView: NSView {
  override var isFlipped: Bool { true }

  override func draw(_ dirtyRect: NSRect) {
    super.draw(dirtyRect)
    let bounds = self.bounds
    let path = NSBezierPath(roundedRect: bounds, xRadius: 12, yRadius: 12)
    white.setFill()
    path.fill()
    hairline.setStroke()
    path.lineWidth = 1
    path.stroke()
    line.setFill()
    NSBezierPath(rect: NSRect(x: 0, y: 0, width: 4, height: bounds.height)).fill()
  }
}

final class HudPanel: NSPanel {
  override var canBecomeKey: Bool { true }
  override var canBecomeMain: Bool { false }
}

final class HudApp: NSObject, NSApplicationDelegate {
  private let title: String
  private let body: String
  private let durationMs: Int
  private let soundName: String
  private var panel: HudPanel?
  private var timer: Timer?

  init(title: String, body: String, durationMs: Int, soundName: String) {
    self.title = title
    self.body = body
    self.durationMs = durationMs
    self.soundName = soundName
  }

  @objc func dismiss(_ sender: Any?) {
    timer?.invalidate()
    timer = nil
    panel?.close()
    panel = nil
    NSApp.stop(nil)
    // stop() waits for the next event; poke the loop so we exit immediately.
    NSApp.postEvent(
      NSEvent.otherEvent(
        with: .applicationDefined,
        location: .zero,
        modifierFlags: [],
        timestamp: ProcessInfo.processInfo.systemUptime,
        windowNumber: 0,
        context: nil,
        subtype: 0,
        data1: 0,
        data2: 0
      )!,
      atStart: true
    )
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    NSApp.setActivationPolicy(.accessory)

    let titleFont = NSFont.systemFont(ofSize: 12, weight: .semibold)
    let bodyFont = NSFont.systemFont(ofSize: 13, weight: .regular)
    let width: CGFloat = 360
    let padX: CGFloat = 16
    let padY: CGFloat = 14
    let closeSize: CGFloat = 22
    let textWidth = width - padX - 12 - closeSize - 12
    let titleHeight = ceil((title as NSString).boundingRect(
      with: NSSize(width: textWidth, height: 40),
      options: [.usesLineFragmentOrigin, .usesFontLeading],
      attributes: [.font: titleFont]
    ).height)
    let bodyHeight = body.isEmpty ? 0 : ceil((body as NSString).boundingRect(
      with: NSSize(width: textWidth, height: 60),
      options: [.usesLineFragmentOrigin, .usesFontLeading],
      attributes: [.font: bodyFont]
    ).height)
    let height = max(72, padY + titleHeight + (body.isEmpty ? 0 : 6 + bodyHeight) + padY)

    let screen = NSScreen.main?.visibleFrame ?? .zero
    let margin: CGFloat = 18
    let x = screen.origin.x + screen.size.width - width - margin
    let y = screen.origin.y + screen.size.height - height - margin

    let panel = HudPanel(
      contentRect: NSRect(x: x, y: y, width: width, height: height),
      styleMask: [.borderless, .nonactivatingPanel],
      backing: .buffered,
      defer: false
    )
    panel.level = .statusBar
    panel.hidesOnDeactivate = false
    panel.isFloatingPanel = true
    panel.becomesKeyOnlyIfNeeded = false
    panel.isReleasedWhenClosed = false
    panel.hasShadow = true
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
    panel.ignoresMouseEvents = false
    panel.acceptsMouseMovedEvents = true

    let card = CardView(frame: NSRect(x: 0, y: 0, width: width, height: height))
    card.wantsLayer = true
    card.layer?.cornerRadius = 12
    card.layer?.masksToBounds = true
    panel.contentView = card

    let titleField = NSTextField(labelWithString: title)
    titleField.frame = NSRect(x: padX, y: padY, width: textWidth, height: titleHeight)
    titleField.font = titleFont
    titleField.textColor = line
    titleField.lineBreakMode = .byTruncatingTail
    titleField.maximumNumberOfLines = 1
    titleField.isSelectable = false
    card.addSubview(titleField)

    if !body.isEmpty {
      let bodyField = NSTextField(wrappingLabelWithString: body)
      bodyField.frame = NSRect(x: padX, y: padY + titleHeight + 6, width: textWidth, height: bodyHeight)
      bodyField.font = bodyFont
      bodyField.textColor = ink
      bodyField.maximumNumberOfLines = 3
      bodyField.isSelectable = false
      card.addSubview(bodyField)
    }

    let close = NSButton(
      frame: NSRect(x: width - closeSize - 8, y: 8, width: closeSize, height: closeSize)
    )
    close.title = "×"
    close.bezelStyle = .inline
    close.isBordered = false
    close.font = NSFont.systemFont(ofSize: 16, weight: .medium)
    close.contentTintColor = mute
    close.focusRingType = .none
    close.target = self
    close.action = #selector(dismiss(_:))
    card.addSubview(close)

    let click = NSClickGestureRecognizer(target: self, action: #selector(dismiss(_:)))
    card.addGestureRecognizer(click)

    self.panel = panel
    panel.orderFrontRegardless()
    panel.makeKey()

    if !soundName.isEmpty {
      NSSound(named: NSSound.Name(soundName))?.play()
    }

    if durationMs > 0 {
      timer = Timer.scheduledTimer(withTimeInterval: Double(durationMs) / 1000.0, repeats: false) { [weak self] _ in
        self?.dismiss(nil)
      }
    }
  }
}

let app = NSApplication.shared
let delegate = HudApp(title: title, body: body, durationMs: durationMs, soundName: soundName)
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
