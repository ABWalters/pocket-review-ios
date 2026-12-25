import ExpoModulesCore
import ObjectiveC
import UIKit

// Hardware-keyboard shortcuts on iPad. JavaScript sends the commands; UIKit reports a press back
// as an `onKeyCommand` event with the id of the command. The commands are returned from the root
// view controller's `keyCommands`, which UIKit reads along the responder chain from the focused view.
public class ReadthroughKeysModule: Module {
  private static weak var current: ReadthroughKeysModule?
  private static var commands: [UIKeyCommand] = []
  static let pressSelector = Selector("readthroughKeyCommandPressed:")

  public func definition() -> ModuleDefinition {
    Name("ReadthroughKeys")
    Events("onKeyCommand")

    OnCreate {
      ReadthroughKeysModule.current = self
    }

    Function("setKeyCommands") { (specs: [KeyCommandSpec]) in
      let built = specs.compactMap { $0.command() }
      DispatchQueue.main.async { ReadthroughKeysModule.install(built) }
    }

    Function("clearKeyCommands") {
      DispatchQueue.main.async { ReadthroughKeysModule.install([]) }
    }
  }

  private static func install(_ built: [UIKeyCommand]) {
    commands = built
    guard let root = rootViewController() else { return }
    let cls: AnyClass = type(of: root)

    // While a text field has focus, offer no commands: UIKit would otherwise take a bare letter
    // from the field and give it to the command.
    let list: @convention(block) (AnyObject) -> NSArray = { _ in
      guard let window = keyWindow(), !isEditingText(window) else { return NSArray() }
      return NSArray(array: commands)
    }
    _ = class_replaceMethod(cls, #selector(getter: UIResponder.keyCommands), imp_implementationWithBlock(list), "@@:")

    let press: @convention(block) (AnyObject, UIKeyCommand) -> Void = { _, command in
      guard let id = (command.propertyList as? [String: String])?["id"] else { return }
      current?.sendEvent("onKeyCommand", ["id": id])
    }
    _ = class_replaceMethod(cls, pressSelector, imp_implementationWithBlock(press), "v@:@")
  }

  private static func keyWindow() -> UIWindow? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    return scenes.flatMap { $0.windows }.first { $0.isKeyWindow }
  }

  private static func rootViewController() -> UIViewController? {
    keyWindow()?.rootViewController
  }

  // True when a text input inside the view tree is the first responder.
  private static func isEditingText(_ view: UIView) -> Bool {
    if view.isFirstResponder && view is UITextInput { return true }
    return view.subviews.contains { isEditingText($0) }
  }
}

struct KeyCommandSpec: Record {
  @Field var id: String = ""
  @Field var input: String = ""
  @Field var modifiers: [String] = []

  func command() -> UIKeyCommand? {
    guard let key = keyInput() else { return nil }
    var flags: UIKeyModifierFlags = []
    for modifier in modifiers {
      switch modifier {
      case "command": flags.insert(.command)
      case "shift": flags.insert(.shift)
      case "option": flags.insert(.alternate)
      case "control": flags.insert(.control)
      default: break
      }
    }
    let command = UIKeyCommand(
      title: "",
      image: nil,
      action: ReadthroughKeysModule.pressSelector,
      input: key,
      modifierFlags: flags,
      propertyList: ["id": id]
    )
    // Arrows and Tab belong to the system unless a command takes priority over it (iPadOS 15+).
    if #available(iOS 15.0, *) {
      command.wantsPriorityOverSystemBehavior = true
    }
    return command
  }

  private func keyInput() -> String? {
    switch input {
    case "return": return UIKeyCommand.inputCarriageReturn
    case "escape": return UIKeyCommand.inputEscape
    case "space": return " "
    case "tab": return "\t"
    case "up": return UIKeyCommand.inputUpArrow
    case "down": return UIKeyCommand.inputDownArrow
    case "left": return UIKeyCommand.inputLeftArrow
    case "right": return UIKeyCommand.inputRightArrow
    default: return input.count == 1 ? input : nil
    }
  }
}
