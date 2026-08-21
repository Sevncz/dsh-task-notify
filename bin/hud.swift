import AppKit
import Foundation

let args = CommandLine.arguments
let title = args.count > 1 ? args[1] : "任务完成"
let body = args.count > 2 ? args[2] : ""
let durationMs = args.count > 3 ? (Int(args[3]) ?? 30000) : 30000
let soundName = args.count > 4 ? args[4] : ""

let app = NSApplication.shared
app.setActivationPolicy(.accessory)

let screen = NSScreen.main?.visibleFrame ?? .zero
let width: CGFloat = 360
let height: CGFloat = 92
let margin: CGFloat = 18
let x = screen.origin.x + screen.size.width - width - margin
let y = screen.origin.y + screen.size.height - height - margin

let panel = NSPanel(
  contentRect: NSRect(x: x, y: y, width: width, height: height),
  styleMask: [.titled, .closable, .nonactivatingPanel, .utilityWindow],
  backing: .buffered,
  defer: false
)
panel.level = .floating
panel.hidesOnDeactivate = false
panel.isFloatingPanel = true
panel.becomesKeyOnlyIfNeeded = true
panel.isReleasedWhenClosed = true
panel.hasShadow = true
panel.title = title
panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]

let field = NSTextField(frame: NSRect(x: 14, y: 16, width: width - 28, height: 48))
field.stringValue = body
field.isBezeled = false
field.drawsBackground = false
field.isEditable = false
field.isSelectable = false
field.font = NSFont.systemFont(ofSize: 13)
field.lineBreakMode = .byWordWrapping
field.maximumNumberOfLines = 3
panel.contentView?.addSubview(field)
panel.orderFrontRegardless()

if !soundName.isEmpty {
  NSSound(named: NSSound.Name(soundName))?.play()
}

if durationMs <= 0 {
  while panel.isVisible {
    RunLoop.current.run(until: Date().addingTimeInterval(0.2))
  }
} else {
  let deadline = Date().addingTimeInterval(Double(durationMs) / 1000.0)
  while panel.isVisible && Date() < deadline {
    RunLoop.current.run(until: Date().addingTimeInterval(0.15))
  }
  if panel.isVisible { panel.close() }
}
