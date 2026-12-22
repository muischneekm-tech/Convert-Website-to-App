# Convert Your Website to Mobile App - Free Template

[![AI Website to App Tutorial](https://img.youtube.com/vi/yAeDQAA1QjY/maxresdefault.jpg)](https://youtu.be/yAeDQAA1QjY)

> Convert your mobile-friendly website into native iOS and Android apps using this free Ionic template.

## 🔁 Freebuff workflow: website → freebuff.app → IPA

Use this workflow every time you make a new website with Freebuff. You need three things: the website, the app name, and the logo.

1. **Host the website on freebuff.app.** Ask Freebuff: "Host my website on freebuff.app." Freebuff publishes the site and gives you a public `*.freebuff.app` link. Use that link in the app.
2. **Point the app at the published website.** Put the `*.freebuff.app` link in `src/app/home/home.page.html`:
   ```html
   <iframe src="https://YOUR-SITE.freebuff.app/" frameborder="0"></iframe>
   ```
3. **Set the app name and bundle ID.**
   - `capacitor.config.ts`: change `appName` to the app name. Change `appId` to a unique ID, for example `com.yourname.yourapp`.
   - `ios/App/App/Info.plist`: change `CFBundleDisplayName` to the app name.
   - `ios/App/App.xcodeproj/project.pbxproj`: change `INFOPLIST_KEY_CFBundleDisplayName` and `PRODUCT_BUNDLE_IDENTIFIER` in both Debug and Release.
4. **Set the logo and splash screen.** Put your logo in `assets/icon-only.png` (1024 × 1024 PNG). Optional: also update `assets/splash.png`, `assets/splash-dark.png`, `assets/icon-foreground.png`, and `assets/icon-background.png`. Then run:
   ```bash
   npx capacitor-assets generate --ios
   ```
   This writes the icon and splash images into `ios/App/App/Assets.xcassets`.
5. **Build the IPA.** Commit and push the changes to any branch. The workflow [.github/workflows/ios-ipa.yml](.github/workflows/ios-ipa.yml) builds the app on a macOS runner and publishes `<AppName>-unsigned.ipa` to the `ipa-artifacts` branch. Download it from the Actions run, or from:
   ```text
   https://raw.githubusercontent.com/<owner>/<repo>/ipa-artifacts/<AppName>-unsigned.ipa
   ```
6. **Install the IPA.** The IPA is unsigned. Sign it with Sideloadly or AltStore on a Mac or PC first. Then install it on the iPhone.

### Prompt to give Freebuff for a new website

> Make my website into an iPhone app. Host the website on freebuff.app. Use app name **[APP NAME]** and this logo: **[LOGO OR LINK]**. Set the right app name and logo, then build the unsigned IPA and give me the IPA file and the freebuff.app link.

## 🚀 Features

- ✅ Convert any mobile-responsive website into an app
- ✅ Works with iOS App Store and Google Play Store
- ✅ Automatic updates when you update your website
- ✅ Native app wrapper with web view
- ✅ Push notifications support (optional)
- ✅ Offline page caching
- ✅ Custom splash screen and app icon
- ✅ Built with Ionic Framework and Capacitor

## 📱 What You Get

This template creates a **native mobile app wrapper** around your existing website. Your website remains the same, but users can:
- Install your app from app stores (once published)
- See your app icon on their home screen
- Access your content through a native app interface

## 📋 Prerequisites

Before you start, make sure you have:
- A mobile-friendly, responsive website
- Node.js installed (v16 or higher)
- Xcode (for iOS development) - Mac only
- Android Studio (for Android development)

## 🛠️ Installation & Setup

### Step 1: Clone This Repository
```bash
git clone https://github.com/jamesonsaunders/Convert-Website-to-App.git
cd Convert-Website-to-App
npm install
```

### Step 2: Configure Your Website URL

Edit `src/app/home/home.page.html` and replace the URL with your website:
```typescript
href="https://yourwebsite.com"; // Change this to your website URL
```

### Step 3: Customize App Identity

Find and replace instances of `com.botgroupllc.convertwebsitetoapp` with your app ID in the project files.
Find and replace `The Lion` with your desired app name in the project files.


### Step 4: Build for iOS
```bash
npm run build
npx cap sync ios
npx cap open ios
```

Then build and deploy from Xcode.

### Step 5: Build for Android
```bash
npm run build
npx cap sync android
npx cap open android
```

Then build and deploy from Android Studio.

## 📺 Video Tutorial

Watch the video: [How to Convert Your Website to a Mobile App with AI](https://youtu.be/yAeDQAA1QjY)

## ❓ Frequently Asked Questions

### Do I need coding experience?
Basic familiarity with command line is helpful, but the tutorial walks you through everything step-by-step.

### Will my website need to change?
Your website should be mobile-friendly and responsive. Backend changes are not typically required.

### How do updates work?
Since the app loads your website, any changes to your website automatically appear in the app. No app store updates required for content changes.

### Can I add native features?
Yes! This template supports Capacitor plugins for camera access, geolocation, push notifications, and more.

## 🚧 Mobile-Friendly Website Requirements

Your website MUST follow these guidelines:
- ✅ Responsive design (adapts to mobile screens)
- ✅ Navigation works on mobile devices
- ✅ No "island" pages (users must be able to navigate back)
- ✅ External links open in new tabs (`target="_blank"`)
- ✅ Fast loading times

## 💼 Need Professional Help?

Don't want to do this yourself? We offer a **done-for-you service**:

**[Website to App Conversion Service](https://webapppasta.com/?channel=github&utm_medium=readme&utm_campaign=convert-website-to-app)**

Includes:
- Complete app setup and configuration
- Custom icon and splash screen design
- Testing on both iOS and Android
- App Store and Google Play submission
- Support through the review process
- 1-2 week turnaround time (typically)
- Improved template with caching (e.g. for user session save) and offline detection

[Book a Free Consultation](https://calendly.com/jamesonsaunders/web-app-pasta)

## 🐛 Troubleshooting

### iOS Build Issues
Make sure you're using the latest Xcode version and have iOS development certificates configured.

### Android Build Issues
Ensure Android Studio is properly installed with SDK version 33 or higher.
Gradle 21.0.7

## 📚 Resources

- [Ionic Framework Documentation](https://ionicframework.com/docs)
- [Capacitor Documentation](https://capacitorjs.com/docs)
- [Apple App Store Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Google Play Store Guidelines](https://play.google.com/about/developer-content-policy/)

## 📄 License

This project is open source and available under the MIT License.

## 🔗 Links

- [Website to App Conversion Service | App Store & Google Play Store](https://webapppasta.com/?channel=github&utm_medium=readme&utm_campaign=convert-website-to-app)
- [Convert Website to App Video Tutorial (YouTube)](https://youtu.be/yAeDQAA1QjY)

## ⭐ Support This Project

If this template helped you, please:
- ⭐ Star this repository
- 🐦 Share on social media
- 📝 Write about your experience
- 💬 Provide feedback or suggestions

---

**Made with ❤️ by Jameson Saunders
