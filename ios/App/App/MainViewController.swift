import UIKit
import WebKit
import Capacitor

// Custom bridge view controller.
// The game draws a 3D canvas. On 3x iPhones it draws 3 times as many pixels as
// the screen points. Capping the pixel density at 2x cuts the pixel count by
// about half and lowers RAM and GPU load.
@objc(MainViewController)
class MainViewController: CAPBridgeViewController {

    private let pixelRatioCap = 2

    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        let source = """
        (function () {
          var cap = \(pixelRatioCap);
          try {
            var original = window.devicePixelRatio || 1;
            var descriptor = Object.getOwnPropertyDescriptor(Window.prototype, 'devicePixelRatio');
            if (descriptor && descriptor.get) {
              try { original = descriptor.get.call(window); } catch (e) {}
            }
            if (original > cap) {
              Object.defineProperty(window, 'devicePixelRatio', {
                configurable: true,
                enumerable: true,
                get: function () { return cap; }
              });
            }
          } catch (e) {}
        })();
        """
        let script = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: false)
        configuration.userContentController.addUserScript(script)
        return configuration
    }
}
