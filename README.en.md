# <img src="./assets/qualix-logo.png" width="64" height="64" alt="Qualix logo" /> Qualix

[![npm version](https://img.shields.io/npm/v/qualix?color=2563eb&logo=npm)](https://www.npmjs.com/package/qualix) [![License: MIT](https://img.shields.io/badge/license-MIT-2563eb)](./LICENSE) [![Language: TypeScript](https://img.shields.io/badge/language-TypeScript-3178c6?logo=typescript&logoColor=white)](./src) [![Android](https://img.shields.io/badge/Android-34A853?logo=android&logoColor=white)](./USAGE.en.md) [![iOS](https://img.shields.io/badge/iOS-111827?logo=apple&logoColor=white)](./IOS_SETUP.en.md) [![Appium](https://img.shields.io/badge/Appium-662d91?logo=appium&logoColor=white)](https://www.npmjs.com/package/appium)

🌐 **English** | [中文](./README.md)

面向 Android 与 iOS 的移动应用自动化测试平台，支持手动编排、脚本回放与测试分析。

![](./screen/1.jpg)

![](./screen/2.jpg)

![](./screen/3.jpg)

## Quick start

Install Node.js 20.19+ or 22.12+, then prepare a device for your platform:

- Android: install Android SDK Platform Tools and connect a device with USB debugging enabled and authorized.
- iOS: use Xcode on a Mac to sign and start WebDriverAgent (WDA 7.0.0 or newer) for a physical device or simulator. Physical devices require computer trust, Developer Mode, UI Automation and USB port forwarding. See [Preparing an iOS connection](./IOS_SETUP.en.md).

```bash
npx --yes --registry=https://registry.npmjs.org/ --prefer-online qualix@latest
```

This command uses the official npm registry and checks online for updates first, reducing the chance of launching an older version because of mirror synchronization delays or local cache.

Develop from source:

```bash
npm install
npm run dev
```

Android manual orchestration and saved-script replay require Appium and the UiAutomator2 driver:

```bash
npm install -g appium
appium driver install uiautomator2
appium
```

iOS manual orchestration and replay connect directly to a running WDA. See the connection steps below.

## Features

| Navigation | Feature |
| --- | --- |
| Test Orchestration | Android / iOS component-tree selection, action recording, flow editing, script saving and replay |
| AI Orchestration Beta | Flow Orchestration / Autonomous Tasks on locally connected Android devices, with Flash / Pro, independent histories, task queues, notes, plans and recording playback |
| Overview → Analytics | Pass rates, duration and trends from orchestration scripts and replay records |
| Settings | Device environment, iOS connections, app platforms, model services, canvas appearance and reports |

Ordinary recording and replay need no model. AI orchestration and recognition require a model supporting image input. Both modes share the configured orchestration model and validate it before execution.

## iOS support

Connect locally attached iOS devices or simulators through an existing WDA for live MJPEG preview, screenshot fallback and recovery, component-tree selection, manual recording and script replay. Variables, branches, loops, linked scripts, screenshot reports and AI recognition nodes are supported.

1. Prepare Xcode and WDA on a Mac. On a physical device, trust the computer, enable Settings → Privacy & Security → Developer Mode, restart and confirm, then enable Settings → Developer → Enable UI Automation. Sign and start WDA, and keep the phone unlocked during testing.
2. For USB-connected physical devices, install the forwarding tool and keep the forwarding process running. Simulators can use the WDA address directly:

```bash
brew install libimobiledevice
iproxy 8100:8100 9100:9100
```

3. Open Settings → iOS Device Connections and select Connect Default Device. Qualix detects WDA at `localhost:8100` and MJPEG at `localhost:9100`. A single device needs no configuration; expand the settings for multiple devices or custom addresses.
4. Add an app preset with the iOS or Universal platform and its Bundle ID. Select the iOS device in Test Orchestration, create a script, then record and replay it. App lists are filtered by device platform, Universal apps remain available, and linked scripts and replay are checked for matching platforms.

Qualix connects to an already running WDA; install, sign and start WDA through Xcode. See [Preparing an iOS connection](./IOS_SETUP.en.md) for complete setup and troubleshooting steps.

iOS currently does not support Android-only keys, Activity waits, clearing app data, the Android gallery, native checked-state checks, UiAutomator locators or replay video recording. AI flow generation, Autonomous Tasks and remote agents currently support Android only.

## New AI workspace

AI orchestration has a unified task home and workspace. Choose Flow Orchestration or Autonomous Tasks in New before sending. The workspace has one conversation area; opening history restores the matching type automatically. Flow tasks automatically show the canvas; autonomous tasks show live action history, plan progress and execution results. Both modes can open a draggable preview window using Device Preview beside History. Queues and notes have direct entries without a More menu. Flow tasks default to sending screenshots, with a checkbox at the top-right of the New input area to turn them off. Autonomous tasks always send screenshots. Image input is verified when sending screenshots. Only autonomous tasks record and play video; flow tasks do not record video. Flow Orchestration generates editable, saved and replayable Appium scripts. Autonomous Tasks acts directly on screenshots and coordinates, saving tasks and results without producing Appium nodes. Switching preserves each view. Conversations, tasks, notes, plans and recording references remain separate. Device and model settings are shared, with exclusive access to each device during execution.

Select the target app in the chat panel on the right and describe the test. Script names are generated automatically. Device preview is on the left; the existing flow editor in the middle supports search, zoom, editing, saving and running. Completed scripts also appear in the manual script library.

Flash observes and acts quickly for a single goal. Pro breaks goals into a test plan and uses the current page, completed checks and recorded evidence to choose actions, including returning across pages to continue testing.

Use System Settings & Readiness to configure the model and runtime paths, then check the device, target app, model connection and image support. Start Automation Task adds work to the queue; tasks on the same device run sequentially.

Tasks run in the local backend. Navigating away or closing the browser does not stop them; reopen them from the queue. Use Stop to terminate a task. Restarting the backend marks unfinished tasks stopped without replaying operations automatically.

Notes & Plans shows test goals, evidence and visited pages, and supports saved notes. Autonomous tasks can record and play segmented video. Recording failures retain the task and history. Flow tasks do not record video.

## Data and compatibility

Existing user data paths and the `ANDROID_MIDSCENE_DATA_ROOT` environment variable remain supported, preserving scripts, settings and history. Legacy names remain only for storage and launch compatibility.

- `.midscene-app/script-cache.sqlite`: settings, apps and manual scripts.
- `.midscene-app/ai-conversations.sqlite`: conversation history, model-returned reasoning and flow drafts.
- `.midscene-app/ai-workspace.sqlite`: task queue, execution events, test plans, notes and recording references.

Up to 20 tasks may be pending. Existing time and action budgets still apply. Stopped or failed tasks retain executed steps for editing. CAPTCHAs, missing credentials or unrecoverable login failures should be reported as blockers rather than successful tests.

`.midscene-app/ai-autonomy.sqlite` independently stores autonomous tasks, histories, plans, notes and model call records; screenshots are saved under `ai-autonomy-images`.

## Documentation and checks

- [Usage](./USAGE.en.md)
- [Preparing an iOS connection](./IOS_SETUP.en.md)
- [AI orchestration](./ai-flow/README.md)
- [Flow nodes](./FLOW_NODES.en.md)
- [AI recognition](./AI_RECOGNITION.en.md)
- [FAQ](./FAQ.en.md)
- [Changelog](./CHANGELOG.en.md)

```bash
npm run build
npm run test:ai-flow
npm run test:ai-flow:ui
```

Install Chromium with `npm run pw:install` before browser tests. Tests use isolated storage and simulated devices and models.

## License

Project code is licensed under [MIT](./LICENSE). Licenses and sources for the standalone recording and Unicode input helpers are included in `assets/scrcpy` and `assets/yadb`.

<!-- generated-docs:start -->

# FAQ

## What should I do if the script or configuration is missing after updating?

Usually it is not that the data is deleted, but that the old version saves the data to the directory where the startup command is located. The new version of `npx qualix` will use the fixed system user data directory by default and try to automatically migrate old data from the current directory at startup.

Default data directory:

Qualix continues to use the data directory before the name change, so there is no need to migrate existing scripts and configurations.

```text
Windows: %LOCALAPPDATA%\android-midscene-automation
macOS: ~/Library/Application Support/android-midscene-automation
Linux: ~/.local/share/android-midscene-automation
```

If you still cannot see the old data after migration, please search for `.midscene-app/script-cache.sqlite` in the previously started directory, and then copy `.midscene-app` to the fixed data directory above. You can also set `ANDROID_MIDSCENE_DATA_ROOT` to point to the original data directory and continue using it.

## What should I do if the same id is positioned in the wrong input box?

If the account box and password box are both `id/tg_edit`, it may be entered into the first input box only by id playback.

Suggestions:

- Directly select the account box and password box respectively to record the input.
- In the node details, confirm whether the selector displays "Duplicate N" and whether "Recommended positioning" displays parent + child.
- If the recommended positioning is inaccurate, expand the recording step and manually modify the parent context selector.
- Clicking on the coordinates is only used as a last resort.

## What should I do if the page jump is not detected after clicking?

Possible reasons:

- The button is currently disabled.
- The account password is incorrect.
- App uses a single Activity, and the Activity does not change.
- Page jumps depend on the network.

Recommended:

- Use "Wait for Appearance" to determine the core elements of the next page, or add "Wait for Activity" to clarify the target page.
- When activity changes are detected, you can choose to continue recording in the current script; you can also split it into two scripts and then use "Connect Script" to connect them in series.
- Single Activity App should not rely on Activity changes, but should use the core elements of the page to determine whether it has entered the target state.

## Why do I not enter the target page after connecting to the script?

- The connection script list will display other saved scripts of the same App, regardless of the entry activity.
- The connection operation itself will not click on the page or actively jump. The previous click, input or startup of the app must first let the device enter the page required by the target script.
- When the target script is bound to the entry Activity, the playback will wait for the Activity; if it is not bound, it will be executed directly from the current screen.
- It is recommended to add "Wait for Activity" or "Wait for Appearance" before connecting across pages to confirm that the page switching has been completed.

## Why is the playback invalid after clicking the App on the desktop?

Some manufacturers' systems limit the control information on the desktop or launcher page, and Appium may not be able to obtain the stable ID of the desktop icon. At this time, "clicking the App icon" recorded on the desktop may not be played back.

It is recommended to add the "Start App" operation after the start node, and the system will open the target App according to the package name, instead of clicking the icon on the desktop. When you need to reset the login status or cache, you can first add "Clear App Cache" and then add "Start App".

## What should I do if the pop-up window only appears once?

Use "Judge Existence".

```text
Check whether the Confirm button exists
  Yes -> Tap the Confirm button
  No -> No action
```

Do not directly use the pop-up window confirmation button as a normal required click, otherwise the script will fail when the pop-up window does not appear.

## When to use wait activity

Suitable for multiple activity apps.

If the App has a single Activity architecture, it is preferred to use:

```text
Wait for a key page element to appear
```

## When to use optional steps

Optional steps are suitable for non-main process blocking items:

- Permission pop-up window
- Agreement pop-up window
- Active pop-up window
- first boot

It is not recommended to make login buttons, submit buttons, and core assertions optional.

## What to do if UiAutomation not connected appears during playback

Component tree refresh and Appium playback cannot occupy UiAutomation at the same time. The current version pauses automatic component tree refresh during playback and retries after cleaning up residual fetching processes when disconnected.

If it still fails:

1. Confirm that the phone remains unlocked and the USB debugging authorization has not expired.
2. Confirm that Appium and UiAutomator2 Driver have started normally.
3. Stop other tools that are crawling the same device component tree.
4. Reconnect the device and play again.

## What to do if the device preview or component tree is not updated

1. First make sure the device is still displayed in the device drop-down box.
2. Click the device preview refresh button to reacquire the screen.
3. Click "Refresh Component Tree" to re-crawl the page structure.
4. Automatic refresh of the component tree will be paused during playback, and will automatically resume after playback is completed.

# Changelog

## [2.1.8]
- [Appium]脚本列表新增“编辑脚本”按钮，合并原有的“修改脚本名称”入口。选中脚本后，可在右侧抽屉中修改名称和步骤 JSON，无需加载到画布。
- [Appium]JSON 编辑器支持行号、语法高亮和格式化。仅在点击“保存”后提示语法错误，自动定位并高亮首个错误行，显示行号、列号和具体原因。

## [2.1.7]
- [Localization] Fix English labels and search for nested actions such as loops and visual-change checks in the new operation library.

## [2.1.6]
- [Appium] Add Scroll to Find Element, Check Attribute, Wait for Attribute, Keyboard Action, Move to Background, Activate App, Open URL / Deep Link, Double Tap, Read / Write Clipboard, Check App State, Network Connectivity and App Permissions. Group them under Element Actions, Device Actions and Waits & Assertions. Network switching and direct permission changes support Android only; iOS uses WDA for the other operations, with applicable limitations documented.
- [Laboratory] Add New Orchestration with a three-column layout: an operation library on the left, a flow canvas in the center and a device inspector on the right.
- [Laboratory] Remove the Midscene page, startup service and dedicated dependencies, and remove its current feature descriptions from the guides. Preserve compatibility with legacy data directories and launch commands.

## [2.1.5]
- [Appium] Allow the script entry to edit the app package and Activity / Bundle ID separately. Automatically prefix Android activities with the package name while accepting existing fully qualified values. Make the iOS entry Bundle ID optional while keeping the app package required.

## [2.1.4]
- [Publishing] Add GitHub Actions and npm Trusted Publishing to build and publish automatically when a version tag is pushed, then verify the version and latest tag on the official npm registry without storing an npm publishing token.

## [2.1.3]
- [Appium] Keep the coordinate fallback switch label on one line, size the label to fit its text, and adjust switch alignment and spacing.

## [2.1.2]
- [Appium] Add a per-node coordinate fallback switch to Click and Click If Exists nodes, enabled by default for compatibility with existing scripts. Save the setting with each node; when disabled, fail if locating the component or reading its position fails instead of clicking recorded coordinates. Other nodes and scripts retain their existing behavior.

## [2.1.1]
- [iOS] Add support for connecting locally attached devices through an existing WDA, including live MJPEG preview, screenshot fallback and recovery, component-tree selection, and script recording and execution.
- [iOS] Use logical point coordinates and reject stale gestures after rotation. Make script execution and manual control mutually exclusive, distinguish internally created and external WDA sessions, and clean up preview connections automatically.
- [App Settings] Add Android, iOS and Universal platforms, defaulting new and existing apps to Universal. Filter apps by the selected device in Test Orchestration and AI Orchestration, while keeping Universal apps available.

## [2.1.0]
- [Appium] Use a compressed accessibility hierarchy by default when collecting components, excluding underlying Flutter content hidden from accessibility. Fix dialog content remaining in the component tree after switching to a native screen. Apply these changes to both local and remote devices.
- [Appium] Select components in the device preview by hierarchy and drawing order, prioritizing components on top to avoid selecting smaller components obscured beneath them.
- [Appium] Save the component hierarchy mode for each step. Newly recorded steps use the compressed hierarchy, while unmarked legacy steps replay with the original full hierarchy to preserve existing XPath locators. Support mixed legacy and new steps, parent and fallback locators, loops, image regions and linked scripts.

## [2.0.9]
- [Appium] Add Export Current Page XML to the component tree. Fetch a fresh, complete component tree for the current page and download it as an XML file to help troubleshoot component locator issues.

## [2.0.8]
- [Appium] Default timeout handling for branch nodes to the right branch in both the editor and replay. Preserve explicit choices to enter the left branch or terminate on timeout.

## [2.0.7]
- Improve the interface

## [2.0.5]
- [Laboratory] Upgrade Midscene to v1.17.5 and load the original official Android Playground directly, removing the custom script generation, script list and settings pages.
- [AI Orchestration] Redesign the task home and workspace with a choice of Flow Orchestration or Autonomous Tasks and Flash / Pro modes.
- [AI Orchestration] Add an independent TypeScript flow generator that creates basic actions and linear flows from the actual device interface.

## [2.0.2]
- [Appium] Check node references, branch ownership and connection scripts before copying the process, and clearly prompt when the target is missing or the script is connected in a loop.
- [Appium] The playback log of the timing node displays the start timing, recording time point or end timing operation, as well as the timer name and ID, retaining the original time and time-consuming data.
- [Appium] The search node supports inputting pure numbers to accurately locate according to the display sequence number. The main canvas and process overview take effect simultaneously, and text searches for names, operations, positioning content and logs are retained.

## [2.0.1]
- [Compatible] The old command will check and run `qualix@latest` online every time it is started, automatically follow subsequent major version upgrades, retain startup parameters, working directory, application environment variables and exit codes; clearly report an error and exit when the check or download fails.

## [2.0.0]
- [Compatibility] Added the `android-midscene-automation` old command compatibility package. After release, you can continue to start Qualix through the original npx command; you will be prompted to use `npx --yes qualix@latest` before starting, and the original parameters, working directory, environment variables and exit codes will be retained.
- [Data] Continue to use the original user data directory, environment variables and browser storage keys. Existing scripts, configurations and interface status do not need to be migrated.

## [1.1.11]
- [Appium] Added a new universal "timing point" operation, which supports starting, recording any stage and ending; it is associated with the timer ID generated by the system.
- [Appium] The "Get Random Value" node supports the selection of existing global or private preset variables; when variables are missing, you can go to add and return to continue configuration to simultaneously protect sensitive candidate content.

## [1.1.10]
- [Appium] Added "Get Random Value" operation node, which supports preset text and TXT extraction, random integers and UUID.

## [1.1.9]
- [Appium] Fixed the problem of connection point offset when expanding nodes and internal folding options in horizontal flow.
- [Appium] Optimize node expansion editing performance, reuse the configuration of unchanged nodes, measure only changed nodes, and reduce repeated rendering and entire image rearrangement.
- [Appium] The configuration page adds "Basic Configuration" and "Model Configuration" groups to merge process appearance, playback and AI-related settings.

## [1.1.8]
- [Appium] A new horizontal display is added to the Flow Editor, and the default is vertical.
- [Appium] Added multiple sets of preset themes to the process appearance configuration, which can uniformly adjust the canvas background, node filling, node border and connection line color; support custom colors, restore default and dark node text adaptation, and the main canvas and process overview take effect simultaneously.
- [Appium] Organize the process appearance configuration interface, unify the layout direction, connection line style and other switch buttons, and adopt a compact theme and color configuration layout.
- [Appium] Node editing configuration adopts a unified left and right arrangement, optimizing the option spacing and folding grouping of various nodes; folded items are changed to instant expansion, merged size updates and reduced repeated measurements, reducing lag caused by rearrangement of the entire image and automatic focusing.
- [Appium] Fixed the problem of the canvas automatically returning to the center after adding a node, retaining the current insertion position and zoom ratio, and maintaining the editing and expansion state of the original node.

## [1.1.7]
- [Appium] Fixed the problem of falsely reporting "Device Automation Service Not Responding" when element condition is approaching timeout.
- [Appium] A new line and curve switch is added to the process editor. Curve is used by default. The configuration is automatically saved and synchronized to the main canvas and process overview.
- [Appium] Optimize multi-branch merging lines: When merging, click the left and right merging lines to center them, increase the vertical spacing, and the curves merge smoothly at the bottom blank space to reduce node occlusion.

## [1.1.6]
- [Appium] Optimize process canvas interaction: click on a node to automatically enlarge and center it, the process overview supports restoring the position, and the AI recognition node prompt words can display up to three lines.
- [Appium] Unify the node editing interface: AI recognition, component positioning, node information and timeout settings use compact grouping to optimize the layout of parameters such as looping, sliding, and zooming.
- [Appium] Component tree search supports switching matching items up and down, and component details display positioning methods and component attributes according to priority.
- [AI Recognition] Add open output instructions and specific modification suggestions for branch prompt word verification.
- [Configuration/UI] Fix the API Key display button and unify the prompt pop-up window, option control and related configuration area styles.

## [1.1.5]
- UI optimization

## [1.1.4]
- [Appium] Fixed the operation timeout in continuous page refresh and the issue of false positive failure when optional elements did not appear.
- [Appium] The script list supports batch import and automatically rebuilds the connection script relationship; the list page is retained after import and the scripts are not automatically loaded.
- [Appium] When clicking a node, component positioning will be used first, and alternative coordinates will be used only after failure; alternative coordinates are displayed in the node configuration and invalid areas are filtered.
- [Appium] Optimize connection script parameters and return value configuration, use adaptive card layout and simplify empty states.

## [1.1.3]
- [Appium] Fixed the problem that after a click operation such as login has triggered an Activity jump, UiAutomator2 still waits for click confirmation, eventually falsely reporting a timeout and occupying the command queue; element clicks first read the real-time area, then click the center coordinates through ADB, and limit the idle waiting time of the interface.

## [1.1.2]
- [Appium] Fixed the problem that after click operations such as login have triggered Activity jump, continuous animation or frequent interface events still make UiAutomator2 wait for a long time, and eventually falsely report click timeout; limit the idle waiting time of the interface to avoid the command queue being occupied for a long time.

## [1.1.1]
- [Documentation] Updated README.md.

## [1.1.0]
- [Midscene] The Midscene integration has been discontinued for ongoing maintenance and existing functionality remains.

## [0.2.4]
- Midscene Android, Android Playground, Core, Playground, Shared and Web modules have been upgraded to 1.14.0.
- Fixed an issue where switching "AI Generation/Custom Step Arrangement" during the Midscene test script generation process would clear the generation status and results; the generation task continues to be executed in the background, and the generated steps and codes are retained after the mode is switched.

## [0.2.3]
- Fixed an issue where Appium destroyed the session due to the default 60-second command idle timeout after long-term execution of ADB operations, delays, or AI recognition, causing subsequent Home key, click, and other nodes to report "invalid session id"; the hosting service turned off the session idle timer, and the external service kept alive through heartbeats and retained 60 seconds of idle recycling to avoid leaving permanent sessions after the creation request was canceled or the cleanup failed.
- Complete ADB timeout and cancellation control for starting the App, cleaning data, coordinate clicks and sliding; no longer continue to start the App after terminating the foreground check, and still clean up the session after an abnormal end.
- Fixed the problem of losing results after a fixed 10-minute timeout in remote playback: tasks are renewed with the agent heartbeat, offline tasks support termination and resubmission of history records after the connection is restored, and result reporting failures are automatically retried and the script will not be executed repeatedly.
- Fixed the problem that the remote device could not manually terminate playback. The cancellation signal was transmitted through an independent heartbeat, compatible with cancellation before task dispatch, and prevented the same device from submitting playback repeatedly.

## [0.2.2]
- Added "Overview → Analysis Page" to summarize Midscene and Appium test data based on saved scripts and real execution records.
- Fixed the problem of a blank saveable form appearing after configuration loading failure, and added independent error prompts and retries; the backend automatically tries to reconnect after disconnection and supports manual reconnection, retaining the page editing content.
- After the Appium Settings fails to automatically save, it retains the latest content to be saved and provides "retry saving"; fixes the problem that after switching or closing the Appium tab, the unsaved draft protection fails when leaving the page.
- The top toolbar of Appium is changed to be arranged according to the page layout, and the narrow screen automatically wraps lines to avoid blocking breadcrumbs; the whole site style and Chinese component copywriting are unified, and repeated theme statements are merged.
- Improve browser regression testing in an isolated data environment, as well as request verification, configuration protection, automatic save retry and statistical caliber testing.

## [0.2.1]
- A new "Help and Version" entry is added at the bottom of the sidebar.
- AI recognition preset prompt words support editing the test scene name and prompt word content. Both default presets and custom presets can be modified and automatically saved.
- After AI recognition enables the branch, you can check "Enable Digging", and then choose to enter the true branch on the left or the false branch on the right; normal recognition results will not be affected.

## [0.1.43]
- A new independent "prompt word optimization model" is added, which is uniformly used to optimize AI recognition prompt words, report prompt words and generate playback test report summaries; both AI recognition and playback reports can input brief requirements and then the model will supplement the prompt words, and the model test will be changed to a pop-up prompt.
- A new report template selection is added to the playback settings. If not selected, the default test report will be used; after the report summary is turned on, the prompt word optimization model will be detected before playback. When the model is unavailable, a pop-up window will prompt and continue to generate a basic report in the default format. When the summary request fails, times out, or returns empty content, the basic report will still be retained and the test results will not be changed.
- The playback output pop-up window supports drag-and-drop adjustment of width and height at the same time, while retaining the minimum size and window boundary constraints.
- The connection script list displays other saved scripts of the same App, which are no longer hidden because the entry Activity is different or unbound; when selected, it indicates the behavior of waiting for the entry page or executing directly from the current screen.
- "Get click coordinates" is added to the click coordinate operation. You can directly click on the device preview screen on the left to fill in the actual X and Y coordinates. No pop-up window is required. Cancellation is supported. Taking points will not perform device operations.

## [0.1.42]
- Fixed an issue where device-side UiAutomator2 remains after playback is terminated or session creation fails, causing component tree refresh to fail.
- AI continuous observation adds a new "early end after detecting a hit" mode, sampling and deduplication while identifying. After a hit, stop observation and continue the process or enter the "Yes" branch; after reaching the maximum observation time, complete the remaining keyframe condition, if there is no hit, go to the original sequence or "No" branch, and support hit condition verification, cancellation and sequential model request timeout.
- AI recognition configuration of Appium parameters, new continuous observation option, support pixelmatch (default), OpenCV (SSIM) and no duplication option.
- AI recognition has added "Continuous Observation", which can set the observation duration and sampling interval. After collecting multiple frames in chronological order, it can be uniformly judged whether the target has appeared or the content has been read. Observation and model timeout are timed separately. Cancellation, sampling logs and test screen previews are supported. The original single-frame recognition remains compatible.
- Midscene configuration adds model provider presets in the official documentation.
- The new AI recognizes the default sequential execution mode. The model answer is written to the log and then continues to the next node; when "Enable branching" is checked and branch questions are modified, the semantics are judged through model verification. If it is not consistent, it will prompt and the branch modification will not be saved.
- Appium Settings adds a new "Screenshot and HTML report" switch that is turned off by default; it must be turned on to collect screenshots before and after the node and generate HTML.

## [0.1.41]
- Fixed the problem of encoder error when starting screen recording on some Huawei devices: use the device's default encoding parameters, reduce the resolution and bit rate and try again when the video stream fails to start, and output diagnostic logs for each attempt.

## [0.1.40]
- When screen recording is turned on, the script names and saving locations of all video clips will be summarized after the Appium server log ends; a clear prompt will appear when no video is generated.
- When screen recording fails to start, the recording is incomplete or fails to be saved, the log clearly indicates the impact on process execution and provides troubleshooting suggestions, while retaining the original error information.
- The playback screen recording supports saving MP4 segments according to the connection script, and saving segments when returning to the parent script to continue execution; historical results can be played in segments, and HTML reports automatically switch videos according to node time. When deleting historical results, all segments are cleared together.

## [0.1.39]
- Midscene related modules have been upgraded to 1.12.7.
- scrcpy video frame integrity repair: reliably transmit video packets, correct keyframe marks, and wait for complete keyframe recovery after buffer overflow, reducing the risk of device preview blur.
- The drop-down setting on the right side of the playback button has added "Record and Playback Video" that is turned off by default, which is not supported by remote devices.
- The image template condition is changed to "expected matching results", and the matching strictness is configured in percentage. At 100%, the risk of subtle pixel differences is prompted; the node displays the expected results, and the log and HTML report display the actual matching, expected matching, score and conditional conclusion respectively, and the original detection algorithm and existing thresholds are retained.
- Remove the AI recognition operation, test entry, and AI model configuration in Appium parameters, and retain the process background color settings; AI node prompts in the old script are replaced, execution is blocked before playback, and branches are not automatically deleted or changed.


## [0.1.38]
- Node type switching is removed; new nodes and unconfigured condition waiting timeouts are unified to 3000ms, and existing custom time and delay, long press and other operation durations remain unchanged.
- Cancel the script editing lock when the activities do not match, and you can edit nodes without the script binding page; the page differences are only a reminder, and the editing protection during recording operations and playback is retained.
- All branch nodes have added "timeout post-processing", which can preset the termination process, enter the left or right branch, and terminate by default; covering element waiting, text matching, check control waiting, AI recognition and image observation timeout, logs and HTML reports indicate timeout branches. Normally false, the upper limit of the number of cycles and the timeout are handled separately, and the device will still be terminated if the device is disconnected or Appium becomes unresponsive.

## [0.1.37]
- Fixed the problem of element search timeout not covering Appium request. When the driver becomes unresponsive, it will stop in time and clearly report an error. It will no longer misjudge that the element cannot be found; unique native positioning will give priority to ID or Accessibility ID.
- The device preview adds device information, showing the device name, brand, model, processor, Android version, physical resolution and current resolution, and supports remote devices; the question mark is located on the right side of the title, and the style is consistent with the global variable help icon.
- Added an independent "Kill APP" operation node, which uses the currently selected application package name by default and supports editing the target package name; stops the application process under the current device user without clearing application data.
- Midscene related modules have been upgraded from 1.12.5 to 1.12.6.

## [0.1.36]
- The new merge supports cancellation: the original merge button is switched to cancel the merge, the branches and deleted duplicate nodes are restored, and the configuration edits are retained; the new common operations in the public process can choose to retain the left side, the right side, or both sides, and prevent restoration when there is a structural conflict. Restore records are saved locally, and export and node replication do not carry historical records.
- Before starting the album, stop the target album process under the current device user and then reopen it; keep the album automatically adapted, do not clear photos and application data, and clearly report an error when the stop fails.
- Fixed the issue where the old backup positioning is still used after modifying element or parent positioning, and the pixel tolerance of screen changes cannot be set to 0.

## [0.1.35]
- A new "Image Condition" branch node is added, which supports local OpenCV template matching, image selection of double templates, black screen, area color and multi-frame change detection; supports component positioning, frame selection area, template collection and upload, continuous sampling and true/false branches, and clearly reports that the decision cannot be made when there is insufficient evidence. HTML reports display metrics and zoomable detection images, protected by sensitive run screenshots.
- A new insertion entrance is added above the merged public node to support new and paste operations. All incoming branches first perform new operations before entering the original public node.
- Fixed the issue where connections were filtered and public nodes were arranged in advance when nested condition was explicitly merged to an outer public node, and cross-layer branch merging was supported.

## [0.1.34]
- Fixed the issue where explicit jumps within the same branch were mistakenly drawn as sequential connections on the canvas, and failed jump targets are no longer incorrectly connected to adjacent nodes.
- Fixed the problem of missing connections and overlapping nodes in the canvas when the condition branch returns to the public subsequent node by default, and the nested branch display is consistent with the playback path.

## [0.1.33]
- The operation menu removes "Assert Existence" and "Assert Text", and uniformly retains "Assert Existence" and its text matching configuration; assertion nodes in old scripts are still compatible with the original execution behavior.
- The "Click Coordinates" node supports editing X and Y coordinates, and the new coordinates will be used for playback after saving; the default node name is updated simultaneously, and the custom name remains unchanged.
- A new "Default Variable" area is added to support global variables and script private variables. Input, condition, positioning and logging support `{{NAME}}` references.

## [0.1.32]
- When adding a screen change end node, multiple groups of paired detection support selection by name and start node number, allowing cross ending; when there is only one group, add it directly, retaining branches and repeated end verification.
- Screen change end node verification covers ancestors and sub-branches: when the same execution path already has a corresponding end node, subsequent branches cannot be added repeatedly; mutually exclusive branches can still be ended separately.
- Added "Historical Results Comparison" to the script list: saves running results, application versions, devices, screenshots and logs, supports filtering to view pass rate, time-consuming trend and failed node distribution, compares two runs and deletes the selected history; manual termination will not be counted in the pass rate, and old reports will not be automatically added.
- Screen change detection compares the current screenshot immediately after each end node is executed to avoid multiple sets of detection reusing the last round of pictures when looping and repeatedly calling the script; when a screenshot is missing, an exception is clearly reported and the old picture is not used to replace it.
- "Start APP" supports adding multiple times in the middle of the process, condition branches and loop bodies, and executes according to the selected position; the connection script only skips the application initialization at the beginning, and the startup operation in the middle is retained normally.
- Midscene related modules have been upgraded from 1.12.2 to 1.12.5.


## [0.1.31]
- The component details display the four positioning contents of Resource ID, Accessibility ID, XPath and UiAutomator, which support copying separately to facilitate the configuration of loop exit conditions; if the corresponding attributes are missing, it will be displayed as not provided.
- "Process Control" adds new bounded loops and exit loops: it supports a fixed number of times and exits when elements appear or disappear. The maximum number of executions must be set; the loop body supports nested conditions, confluences and connection scripts. The exit node can select the current or outer loop. When exiting the outer loop, the inner loop will be ended at the same time and the target loop end path will be executed directly. The log and HTML report will mark the round and exit target.
- A new process node search is added, which supports filtering by name, operation type, positioning content and log keywords, displays the branches and switches between multiple results; the ordinary canvas and process overview support positioning highlighting, without changing the node layout and batch selection status.
- Midscene related modules have been upgraded from 1.12.0 to 1.12.2.
- The recording workspace supports dragging and dropping to adjust device preview and component tree column width, automatically saves the layout, and supports restoring to default.

## [0.1.30]
- A new node batch deletion function is added, which supports multi-selection of nodes. The selected nodes and their sub-nodes are marked with a soft red background and light text, and are deleted uniformly after confirmation. Synchronous operation of normal and enlarged views is supported.

## [0.1.29]
- A new "Merge Branch" is added to the condition node, which supports the selection of the starting point of a common process on one side and merges both sides into the same intermediate process; the other side can retain unique operations or confirm the deletion of duplicate suffixes, and supports nested conditions and various branches. The public node is only executed once and will not be deleted along with the node on one side.
- Merge the Checkbox and RadioButton condition entrances into "Condition Check", and add Switch support; automatically verify component types and checkable attributes when adding and playing back, read the real-time checked status and enter the true / false branch, without changing the control status, and is compatible with existing independent condition nodes.
- "Process Control" adds a new termination process node. When the node is executed, it will actively end the playback and no longer execute subsequent nodes or connection scripts. When the child script is triggered, the entire process will also end, and the execution log and report will be retained. It will not be regarded as an execution failure.
- "Device Operation" adds a new node for starting the photo album sequence, giving priority to parsing the system photo album entry, and searching for installed common photo album applications if necessary; only opening the photo album, not selecting photos, and recording the actual startup application in the log, and clearly reporting an error when it is not found or fails to start.
- Appium Settings adds a new process background color setting, which is light green by default. It supports pre-selected colors, color pickers, #RGB / #RRGGBB input checksums and restores to default; it is persisted after saving, and the normal canvas, enlarged view and connection script preview are uniformly applied.

## [0.1.28]
- The process background color in the Appium Settings is an independent area and is displayed separately from the node model configuration. Preselected colors, custom colors and save entries are retained.
- "Component Operation" adds a new text click branch node, no need to pre-select elements, supports exact matching and fuzzy matching of native component text; after matching and clicking, it enters "Matching text", if it times out and fails to find it, it enters "Unmatched text". Supports text editing and timeout, multi-element matching and click exception clear error reporting, logs and reports retain branch results.
- "Process Control" adds a new output log node, which supports setting log content and custom keywords. The default output is `stageLog:content`; it supports editing after addition, and the log content is retained during playback of real-time output, log files and reports, and keywords are added line by line to multi-line content.
- Added a new AI recognition condition node, where you can enter recognition requirements such as buttons being available and the screen being black, and returning `true / false` through the current device screenshot and entering the corresponding branch; Appium Settings supports independent settings of Base URL, API Key, Model Name and test model, and the model must support image input.
- A new element mode is added to the long press operation. New nodes perform long press according to element positioning by default. Added pop-up windows and node configurations support switching element/coordinate mode and modifying the long press time. The old script retains the coordinate long press behavior.
- Add native Checkbox and RadioButton status condition nodes, verify the selected element type when adding, read the `checked` attribute during playback, and press `true / false` to enter the corresponding branch without changing the check status; the component details display the native check attribute, and the playback log and report record the condition results.

## [0.1.27]
- npx android-midscene-automation uses a fixed system user data directory to save scripts, configurations, reports and runtime files by default at startup, and attempts to migrate the data in the old startup directory at startup to reduce the risk of "missing" scripts or configurations after the upgrade.
- Added script list copy and rename capabilities, which can directly generate a copy of "original file name copy" and modify the script name, making it easier to reuse existing recording processes.
- Added the ability to detect screen changes, support frame selection of the device preview area or use the currently selected element as the detection area, and compare the differences between the before and after screenshots in the same branch through "Detect Screen Change N-Start Node/End Node".
- The results of detecting screen changes are written into Markdown and HTML playback reports, which display the detection area, threshold, maximum change ratio, reference frame, comparison frame and difference map. HTML images support clicking to enlarge the view.
- A new empty node is added, used as a no-operation placeholder node in the sequence process, and used in conjunction with screen change detection or process orchestration.
- Optimize the insertion, deletion, copying, scaling and condition branch layout of flowchart nodes, and fix problems such as connection delays after adding nodes, invisible nodes after scaling, disordered branches after deleting detection nodes, and repeated addition of the same end node.
- Playback report screenshots and screenshot nodes are changed to use ADB screenshots to avoid blocking the UiAutomator2 command queue after Appium /screenshot times out; a more accurate timeout prompt will also be displayed when Appium request times out.

## [0.1.26]
- Fix the problem of copying and pasting process nodes to avoid `structuredClone` failure, the disappearance of the original node after pasting, incorrect branch insertion position, and relative position deviation after copying.
- Fixed the issue where the entry add button is missing when judging that a branch already has nodes. The branch entry will now retain insertable nodes and be correctly connected to the first branch node.
- The sliding operation supports modifying the starting point, end point coordinates and sliding duration in adding pop-up windows and node configurations.
- The long press operation supports setting the long press time, and displays the long press coordinates and duration in the node card.

## [0.1.25]
- Android device preview resumes using scrcpy real-time stream, optimizes real-time stream parameters, and reduces screen blur caused by H.264 frame loss; when refreshing the screen, the underlying Playground preview stream will be restarted and wait for the session to be ready.
- The test script generates a new prompt word template, which can switch between general prompt words, advertising testing, form filling, chat dialogue, player testing, search list, order payment, permission pop-up window, personal settings and H5/WebView, and supports editing or uploading the current original Prompt.
- Optimize the AI generation process and support background processing and termination of generation; lock the original prompt during generation, click "AI Generation" again to restore the progress pop-up window, and no additional prompts will pop up after termination.
- Optimize the script generation prompt word strategy to distinguish tested targets such as advertisements, players, and pop-up windows from irrelevant blocked content. The login process adds blocked pop-up window processing after login and successful determination of the unblocked homepage.

## [0.1.24]
- A new save verification has been added to the running configuration of Settings. The Android SDK path must contain `platform-tools/adb`, and the playback report directory must be filled with an existing and writable absolute path.
- `Model Name` and `Model Family` of Midscene custom providers are changed to input boxes. When `Base URL` matches a known provider, the model name and model series are automatically filled in, and an official configuration description entry is added next to the field.

## [0.1.23]
- The frequently asked questions are split into independent `FAQ.md` documents, and a jump entry is added to the "Function Document" of README.

## [0.1.22]
- Upgrade Midscene related dependencies to `v1.12.0`

## [0.1.21]
- The recording step flow chart has been upgraded to an independent canvas and node card view, and the node content layout, operation icon, selected state, batch copy and restore location experience have been optimized.
- Unify the styles of ordinary flow lines, operation button connections and branch condition lines, calculate the connection position according to the actual height of the node, and repair the problems of line color inconsistency, breakage, redundant lines, node overlap and branch misalignment.
- Optimize the condition branch layout and unify the T-shaped connection style of "yes/no" branches to avoid stacking of branch nodes, confusing left and right branch connections, and an extra third branch.
- The connection script supports read-only preview. Use the eye icon to open the preview pop-up window. The preview content is displayed in the center. Modifications still need to be done after loading the script.
- When the connection script is played back, the repeated "Start App" and "Clear App" operations after the start of the child script will be skipped, reducing repeated initialization during cross-script connections.
- Remove redundant connection operations such as "Connect to the next node", "Cancel the connection" and "Continue the main process", and retain the replication node as the main reuse method.
- Fixed an issue where clicking the action button or node configuration after zooming in on the panel would reset the zoom, maintaining the current canvas size and position.

## [0.1.20]
- The Appium process supports copying and pasting of single nodes, continuous nodes, and complete condition sub-processes.
- Optimize the condition branch layout and process overview, and support editing of the complete process in the overview.
- Appium session is decoupled from the "Launch APP" node and avoids misidentification of system activities such as desktop and settings as script entries.
- Fixed the problem of complex condition script failing to load and being unable to enter "Current Recording" after loading.

## [0.1.19]
- Replay output supports retaining the full Appium service log and can be manually terminated during execution.
- Added single-file HTML screenshot playback report, providing timeline, step navigation and continuous playback effect.

## [0.1.18]
- Instructions for use and update records are automatically embedded in the README and can be viewed directly on the npm page.

## [0.1.17]
- A new online document viewing portal has been added to support rendering instructions and update records.

## [0.1.16]
- Optimize the layout of the Settings page and classify the preset App parameters into the running configuration area.

## [0.1.15]
- README adds two testing methods, Midscene and Appium, and environment requirement descriptions.
- Make it clear that Midscene requires a model to be configured, and Appium can run without a model.

## [0.1.14]
- Settings supports specifying the Android SDK and playback report directory, and checking the Android SDK before playback.
- After the playback is completed, a Markdown report containing node configuration, execution results and logs is generated.
- The script list supports JSON script import and download.
- The device preview is connected to the scrcpy real-time screen, and the component tree can be automatically refreshed as the page and activity change.
- Playback output is changed to real-time streaming logs, and UIAutomator concurrency and exception recovery capabilities are enhanced.
- The condition branch supports text matching, connecting scripts of different activities and main process playback after connection.
- Added node notes, unsaved reminders and page status persistence.

## [0.1.13]
- Fixed the problem that the historical script could not be overwritten and saved after adding new nodes.
- Fixed an issue where connection scripts were not continuing in sequence.

## [0.1.12]
- "Start APP" is unified as the process start node operation, and each script can be added at most once.
- Automatically skip repeated startup operations of child scripts when connecting to script playback.

## [0.1.11]
- Fix update record access link in npm page.

## [0.1.10]
- The npm package adds project update records and cleans up internal document links that are not published with the package.

## [0.1.9]
- The recording steps are upgraded to draggable, zoomable, and editable flowcharts that support "yes/no" branching.
- Supports inserting operations anywhere in the process and editing nodes, locators, timeouts, and input content.
- Supports Activity jump detection and single Activity script recording protection.
- Supports connecting saved scripts and combining login, homepage and other cross-page testing processes.
- Added a new script management list to load, delete and play back recorded scripts.

## [0.1.8]
- Added selector uniqueness detection and parent context positioning to solve the problem of multiple components sharing the same ID.
- Playback supports multi-level positioning and coordinate retrieval, and records page checkpoints and complete failure diagnostic information.

## [0.1.7]
- If there is a new addition, click, enter, clear, return and other optional operations.
- Added waiting and condition capabilities such as waiting to appear, judging existence, and waiting to disappear.

## [0.1.6]
- Added a new reusable device preview that supports clicking on the screen to select component tree nodes and refreshing the real-time screen.
- The component tree supports scrolling and displays the current activity.
- The recording operation is selected through the "Add Operation" menu.

## [0.1.5]
- For the first time, Appium model-free recording and playback capabilities are provided.
- Supports recording clicks, inputs, assertions, and delays from the component tree and saving them as replayable scripts.
- App package names and default apps in Settings are managed uniformly.

<!-- generated-docs:end -->
