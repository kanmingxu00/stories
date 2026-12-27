import Expo
import ExpoModulesCore
import React

/// iOS writes every request and its answer to Library/Caches/<bundle id>, whatever Cache-Control says:
/// sign-in tokens, email codes and the words of stories. This turns that off for the whole app, and
/// deletes what an earlier version stored. Expo Go can't load it; there, src/lib/diskTraces.ts does what it can.
public class NoURLCacheSubscriber: ExpoAppDelegateSubscriber {
  /// Called just before the app's own main code: earlier than anything that could make a request.
  public func subscriberDidRegister() {
    Self.deleteStoredRequests()

    // For whatever makes its own session: a default one takes the shared cache.
    URLCache.shared = URLCache(memoryCapacity: 0, diskCapacity: 0)

    // `fetch`, then XMLHttpRequest and React Native's own images. Otherwise as they set themselves up.
    ExpoFetchCustomExtension.setCustomURLSessionConfigurationProvider { Self.configuration() }
    RCTSetCustomNSURLSessionConfigurationProvider { Self.configuration() }
  }

  private static func configuration() -> URLSessionConfiguration {
    let configuration = URLSessionConfiguration.default
    configuration.urlCache = nil
    configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
    configuration.httpShouldSetCookies = true
    configuration.httpCookieAcceptPolicy = .always
    configuration.httpCookieStorage = HTTPCookieStorage.shared
    return configuration
  }

  private static func deleteStoredRequests() {
    let files = FileManager.default
    guard let id = Bundle.main.bundleIdentifier,
      let caches = files.urls(for: .cachesDirectory, in: .userDomainMask).first else { return }
    let folder = caches.appendingPathComponent(id, isDirectory: true)
    let names = (try? files.contentsOfDirectory(atPath: folder.path)) ?? []
    for name in names where name.hasPrefix("Cache.db") || name == "fsCachedData" {
      try? files.removeItem(at: folder.appendingPathComponent(name))
    }
  }
}
