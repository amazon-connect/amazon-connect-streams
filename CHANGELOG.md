# CHANGELOG.md

## [2.32.1] - 2026-12-28
Send one Accepted event for an auto-accepted campaign preview call.

src/softphone.js
  - contact.onAccepted fired twice for an auto-accepted campaign preview call: once when the call
    was auto-accepted, and again when its softphone session connected. Streams no longer sends the
    second Accepted event for a campaign preview contact.

## [2.32.0] - 2026-12-21
Add the on-demand after contact work (ACW) APIs. The bundles are built with Connect SDK 1.0.16.

src/api.js
  - Add contact.enableACW(callbacks) and contact.disableACW(callbacks), which turn after contact
    work on or off for a connected contact when the agent's ACW mode for its channel is
    ON_DEMAND. The failure callback receives the error.
  - Add contact.isACWEnabled(), which resolves to { enabled }, whether ACW is enabled for the
    contact.
  - Add agent.getACWConfigurations(channel), which resolves to the agent's ACW mode per channel,
    keyed by uppercase channel name ("VOICE", "CHAT", "TASK", "EMAIL"). The channel argument may
    be uppercase or lowercase, or omitted or null for every channel.

src/index.d.ts
  - Declare the four APIs and the types ACWMode, ACWChannel, ACWConfigurations, ChannelACWConfig,
    CallbackACWConfig, ACWRequestCallbacks, ACWRequestError and ACWEnabledStatus.

Documentation.md
  - Document the four APIs.

package.json
  - Move the @amazon-connect/* dependencies from 1.0.15 to 1.0.16. The ACW APIs need
    @amazon-connect/contact 1.0.16.

## [2.31.2] - 2026-12-15
Keep more contact data out of Streams logs, and log when the voice enhancement audio stops.

src/api.js
  - The "getSpeakerId succeeded" log entry carried the whole GetContact response. Streams writes it
    when a Voice ID call finds the contact's speaker, for example through
    voiceConnection.getVoiceIdSpeakerId(), and sends it to Amazon Connect. The entry now carries
    only the contact ID. What getVoiceIdSpeakerId() resolves to is unchanged.

src/client.js
  - The "Sending API_REQUEST event" log entry carried the request parameters, such as the digits of
    a connection.sendDigits() call, a dialed phone number or an agent's desk phone, in the logs
    that Streams sends to Amazon Connect. The entry now records only the method name. The request
    is unchanged.

src/core.js
  - The CCP no longer keeps or sends to Amazon Connect the "[Window IO Stream] message event came
    from somewhere other than the CCP iFrame" line, which Streams 1.6.8 to 1.7.4 on the page that
    embeds the CCP writes with the whole message data.

src/log.js
  - A log entry records "[redacted]" in place of an MD5 digest for the string value of any
    customerId, speakerId, customerSpeakerId or presignedUrl field, in any letter case.
  - A logged ringtoneUrl keeps only the part before "?" or "#", so a presigned ringtone URL no
    longer puts its security token and signature in the logs. The ringtone still loads the full
    URL.
  - Log entries that the page embedding the CCP forwards are redacted again before they are sent to
    Amazon Connect. A forwarded "getSpeakerId succeeded" entry, which an older Streams writes with
    the whole GetContact response, is not sent.

src/mediaControllers/chat.js
  - The "Chat media controller init" log entry carried the chat media info, which includes the
    participant token and the customer name. It now carries only the contact, initial contact and
    participant IDs, the active region and the region and features of the media factory.

src/ringtone.js
  - The "Ringtone Playback Failure" log entry records currentSrc without its query string and
    fragment.

src/voiceEnhancementProvider.js
  - Streams logs each state change of the voice enhancement audio context, and warns when it
    connects a stream while that context is not running. The browser can stop the context, for
    example on an audio device change, and the enhanced stream then carries no audio.

## [2.31.1] - 2026-11-19
Fix a softphone call that could be refused on back-to-back calls, ship the attribution files in
the npm package, correct the API documentation, and make the release build stricter. The bundles
are built with the same Connect SDK packages, 1.0.15.

src/core.js
  - The softphone could refuse an incoming call with "duplicate session detected, refusing to
    setup new connection" when one agent snapshot both removed the previous voice contact and
    offered the next one, which can happen for back-to-back calls when After Contact Work is off.
    Within a single snapshot, removed contacts now fire ENDED and DESTROYED before added contacts
    fire INIT, the same order consumers already see when the two changes arrive in separate
    snapshots.

package.json
  - The npm package includes NOTICE.txt and THIRD_PARTY.txt.
  - Remove nine development dependencies, mocha, nyc, sinon and jshint among them, and the
    mocha test script.
  - npm run release fails on any lint warning, and runs type-aware lint rules over src
    (tsconfig.lint.json).

Documentation.md
  - engagePreviewContact(), getPreviewConfiguration() and isPreviewMode() are documented as they
    behave: they take no argument and return a Promise. engagePreviewContact() resolves to
    { participantId }, getPreviewConfiguration() resolves to { autoDialTimeout,
    canDiscardPreview } and rejects when the contact has no preview configuration, and
    isPreviewMode() resolves to a boolean.
  - Document the email ringtone options of initCCP() and the allowExtendedPersistentConnection
    softphone option.
  - The Global Resiliency link points at Documentation-GR.md, and the unit test command is
    npm run test-jest.

Documentation-GR.md, README.md, cheat-sheet.md
  - Link the subdomain-based instance alias and migration notes to the AWS documentation,
    document the email ringtone options and npm run test-jest in the README, and fix two
    cheat-sheet examples.

## [2.31.0] - 2026-11-06
Connect chat sessions over dual-stack (IPv4 and IPv6) endpoints when the instance is
dual-stack, remove the deprecated Disaster Recovery bundle and the shared-worker entry point,
fix four subscription APIs, forward the email ringtone options to the embedded CCP, and stop
one throwing callback from blocking the others.

Breaking: the names below are removed. The API documentation describes none of them.
initCCP() no longer reads the disasterRecoveryOn option.

release/connect-streams-dr.js, release/connect-streams-dr-min.js
  - No longer built or published. The Global Resiliency APIs in Documentation-GR.md replace
    them.

src/core.js
  - Remove connect.core.initDisasterRecovery and the rest of the legacy Disaster Recovery path.
    initCCP() ignores the disasterRecoveryOn option, so the default iframe refresh interval is
    5 seconds for every page, and connect.core.region, connect.core.suppressContacts and
    connect.core.forceOffline are no longer set.
  - Remove connect.core.init, connect.core.initAgentAppClient,
    connect.core.initTaskTemplatesClient, connect.core.getAgentAppClient,
    connect.core.getTaskTemplatesClient, connect.core.agentAppClient and
    connect.core.taskTemplatesClient. Only the shared-worker entry point set up these clients.
  - Forward email.disableRingtone and email.ringtoneUrl from initCCP() to the embedded CCP, so
    the email ringtone can be disabled or replaced.
  - Run each WebSocket subscriber callback on its own, so a callback that throws is logged and
    the other subscribers still receive the message.
  - connect.core.getFrameMediaDevices() rejects with the enumerateDevices() error instead of
    waiting for its timeout.
  - A failed Web Lock request for the login popup is logged instead of left unhandled.

src/client.js
  - Remove connect.AgentAppClient and connect.TaskTemplatesClient.

src/event.js
  - Remove connect.DisasterRecoveryEvents.

src/util.js
  - Remove connect.isSharedWorker() and connect.TRANSPORT_TYPES.AGENT_DISCOVERY.
  - Add connect.invokeSafely and connect.invokeAllSafely, which run consumer callbacks so that
    one that throws is logged and does not stop the caller.

src/worker.js
  - Removed, with connect.worker. It was the shared-worker entry point of the CCP and never ran
    in a page that calls initCCP().

src/mediaControllers/chat.js
  - The chat session uses dual-stack endpoints when the instance's network type is DUAL_STACK.
    Any other network type, or a failed lookup, keeps the IPv4 endpoints, and the session still
    connects.
  - Publish the ChatSessionFailure and ChatSessionFailureReason metrics when a chat session
    connects, fails to connect, loses its connection, or has no resolved contact region. The
    connect and connect-failure metrics carry a NetworkType dimension, DUAL_STACK or IPV4.

src/api.js
  - Add connect.User.getNetworkType(), which resolves to the instance's network type,
    DUAL_STACK or IPV4.
  - VoiceConnection.onCanResumeParticipantUpdated now subscribes, and unsubscribe() on the
    subscription it returns removes the handler. It called a voice-client method that does not
    exist, so it threw a TypeError.
  - unsubscribe() on the subscriptions that VoiceConnection.onParticipantHold and
    VoiceConnection.onParticipantResume return now removes the handler. It left out the
    connection id, so the handler stayed and the callback kept running.
  - unsubscribe() on the subscription that
    SessionExpirationWarningManager.onSessionExtensionError returns now removes the handler. It
    removed a handler on a different topic, so the handler stayed.
  - voiceConnection.enrollSpeakerInVoiceId() rejects when an enrollment status check fails,
    instead of never settling.

src/softphone.js
  - The end-of-call softphone report includes allowExtendedPersistentConnection.
  - A failed microphone-permission query is logged instead of left unhandled.
  - A chat, task or email contact no longer makes the softphone manager log a TypeError, and one
    already open no longer stops the softphone manager from starting. It subscribed to
    onParticipantResume on every contact's agent connection, and only a voice connection has
    that method.

src/ringtone.js
  - A failed re-apply of the ringtone output device is logged as a warning instead of left
    unhandled. Browsers without setSinkId log this warning when a ringtone loads.

src/index.d.ts
  - Add EmailOptions, and the email option on InitCCPOptions and OptionalInitCCPOptions.

package.json
  - Add the @amazon-connect/user dependency, and move the @amazon-connect/* dependencies from
    1.0.12 to 1.0.15. connect.User.getNetworkType() needs @amazon-connect/user 1.0.15.
  - Remove the Disaster Recovery build scripts.

test/unit/jest.config.js
  - The coverage thresholds rise from 0 to 85% of statements and lines and 75% of branches and
    functions, so npm run release fails below them.

.eslintrc.json
  - Changed. This file, like the one it replaces, extends a style package that is not on npm.
    npm run release and the public CI do not read it: they lint with npm run lint-strict, which
    reads .eslintrc.strict.json.

## [2.30.2] - 2026-10-13
Delegate the loopback-network permission to the embedded CCP iframe so VDI
softphone redirection can reach its local loopback socket in Chrome and Edge
147+.

src/core.js
  - Add loopback-network to the allow attribute of the CCP iframe created by
    connect.core._createCCPIframe. Delegation grants nothing on its own; access
    still requires the browser permission or enterprise policy, so embedders
    that do not use VDI see no change in behavior.

## [2.29.0] - 2026-08-21
Enable persistent connection on page load, and expand softphone audio-quality
telemetry. Includes a fix for a jitter metric that was reporting an unbounded
cumulative value.

src/softphone.js
  - Pass isPersistentConnectionOnPageLoadEnabled: true to
    RtcPeerConnectionManagerV2. The peer connection is now established on page
    load rather than on first contact; the feature is generally available, so
    the flag is set unconditionally. The page-load logic itself lives in
    amazon-connect-rtc-js.
  - Fix jitterBufferMillis, which was being fed the RtcJS jbMilliseconds field.
    That field was repurposed from RTP jitter (a small per-packet variance) to
    the cumulative jitterBufferDelay, which grows for the life of the call and
    could reach values large enough to fail the telemetry payload.
    jitterBufferMillis now reads jitterMilliseconds, restoring the field's
    original meaning, and the cumulative delay is reported separately as
    jitterBufferDelayMilliseconds, averaged over jitterBufferEmittedCount.
  - Add concealmentEvents to the AUDIO_INPUT per-second statistics, and
    echoReturnLoss and echoReturnLossEnhancement to AUDIO_OUTPUT.
  - Add end-of-call report fields: microphonePermission, deviceMemory, the
    audio track settings (noiseSuppression, autoGainControl, echoCancellation,
    voiceIsolation), networkEffectiveType, networkRtt, audioInputDevices,
    audioOutputDevices, timeSinceLastCallSeconds,
    pcmCreationToFirstCallSeconds, and
    isPersistentConnectionOnPageLoadEnabled.
  - Capture audio track settings on the session report when a track is
    replaced, so the settings above reflect the track actually in use.
  - Stop double-wrapping the aggregated stream statistics: sendSoftphoneReport
    was calling addStreamTypeToStats on values that stopJobsAndReport had
    already converted to RTPStreamStats.

Required amazon-connect-rtc-js version
  - If you set softphone.allowFramedSoftphone to true, you can ignore this: the
    softphone session runs inside the embedded CCP, which supplies its own
    amazon-connect-rtc-js.
  - If you set softphone.allowFramedSoftphone to false, or leave it unset (it
    defaults to false), the softphone session runs in your own page against the
    amazon-connect-rtc-js you bundle. Use v1.3.3 or later, which exposes
    jitterMilliseconds and jitterBufferEmittedCount. On earlier builds the new
    jitter fields resolve to undefined and are omitted from the report; the
    other fields above are unaffected.

Unit tests added and updated for the telemetry changes.

## [2.28.3] - 2026-08-13
Default the console echo level to WARN, and correct the agent.createTask
TypeScript typings.

src/log.js
  - Default the Logger echo level to WARN instead of INFO, so INFO/DEBUG/TRACE
    entries are no longer echoed to the browser console by default (noisy for
    integrators embedding the CCP). Integrators can still opt into a lower level
    via setEchoLevel (GitHub #1094).

src/index.d.ts
  - Make TaskContactDefinition.description and TaskContactDefinition.references
    optional, matching runtime behavior (createTask, implemented in
    amazon-connect-taskjs, only requires name and, for non-templated tasks,
    endpoint).
  - Add a CreateTaskCallbacks interface whose success callback receives the
    created task's contact id ({ contactId: string }), and point
    Agent.createTask at it instead of the shared SuccessFailOptions (whose
    success callback passed no data). Backward compatible: existing zero-argument
    success callbacks remain assignable.

Unit tests updated and added for the echo-level change.

## [2.28.2] - 2026-08-07
Fix variable that was missing a function declaration. This caused build issues for app running in Strict mode.

## [2.28.1] - 2026-08-06
Bug fixes and defensive hardening across the agent, contact, logging, and
chat paths, plus supporting type and build changes.

src/core.js
  - Fire ENDED before DESTROYED when a contact is removed without having
    passed through an inactive state, so subscribers relying on ENDED are
    not silently skipped. Tracked via connect.core.endedEventTracker.
  - Emit the new AgentEvents.CLEARED_NEXT_STATE when an enqueued nextState
    is cleared (e.g. the agent returns to Available before the enqueued
    transition applies), keeping subscriber views accurate (GitHub #1063).

src/log.js
  - Guard redactSensitiveInfo against circular references and pathological
    nesting with a WeakSet cycle check and a depth cap. Previously such an
    object overflowed the call stack before the entry was recorded, taking
    down CCP initialization (GitHub #1096).

src/api.js
  - Add an optional params.timeout to Agent.connect so a dropped upstream
    response can no longer hang callers indefinitely (GitHub #1090). A
    settle-once guard keeps the timeout and a late real response from both
    firing.
  - Add Agent.prototype.onClearedNextState and the private
    Agent.prototype._getInstanceRegion helper.

src/util.js
  - Add the connect._parseRegionFromArn and connect._getContactRegion
    internal helpers.

src/index.d.ts
  - Type the Global Resiliency callbacks (FailoverPendingData,
    FailoverCompletedData, OnConfigureErrorCallback) instead of bare
    Function, widen getActiveRegion() to string | null | undefined to match
    runtime behavior, declare onClearedNextState and CLEARED_NEXT_STATE,
    and mark scheduledTime and idempotencyToken optional.

webpack/common.js, webpack/connect-streams-test.config.js
  - Set devtool to false so the release bundles stop emitting .js.map
    files. Nothing consumed them: .nycrc.json sets sourceMap false and
    Jest gets coverage from babel-plugin-istanbul. Removes the five
    previously committed release/*.js.map artifacts.

## [2.28.0] - 2026-07-28
- Added support for Microsoft Azure Virtual Desktop and Windows 365 audio optimization via Multimedia Redirection (MMR). Set `VDIPlatform: "AZURE"` in the softphone params of `initCCP()`, or rely on automatic detection when MMR call redirection is active.
- Added `vdiMetadata` and `vdiClientVersion` fields to the softphone session telemetry report.

## [2.27.3] - 2026-07-27
- Removed `contact.getContactArn()` and `contact.canTransferContact()` till upcoming release.
  
## [2.27.2] - 2026-07-22
- Added Jest unit test coverage for `agent`, `bargein`, `chatBarge`, `connections`, `contact`, `contactEvents`, `core`, `global-resiliency`, `log`, `ringtone`, `softphone`, `util`, `voiceEnhancementProvider`, `voiceid`, and `worker`.
- Switched the `release` npm script to run the Jest unit suite (`build-streams-test` + `test-jest`) in place of the Mocha unit suite, while continuing to run the Mocha `drCoordinator` suite.

## [2.27.1] - 2026-07-08
- Removed the `lint`, `lint-fix`, `format`, and `prepublishOnly` npm scripts from `package.json`.

## [2.27.0] - 2026-07-08
- Added `secondaryCCPUrl` and `enableGlobalResiliency` to the `initCCP` options type definitions, so TypeScript users can pass these built-in Global Resiliency options to `initCCP()` without module augmentation.
- Added `connect.globalResiliency.onFailoverDetected()` to subscribe to Global Resiliency failover detection. The callback fires as soon as a change to the agent's active AWS Region is first detected — before any decision is made about whether to wait for active contacts to end — and receives a `{ nextActiveRegion }` object. It is always the first failover event to fire, followed by either `onFailoverPending` (if the agent has active contacts) or `onFailoverCompleted` (if not). Duplicate detections for the same target region are deduped.
- Deprecated the `softphoneAutoAccept` field in `AgentConfiguration`. Use `contact.isAutoAcceptEnabled()` instead, which covers all contact types.

## [2.26.0] - 2026-06-16
- Added dual call support, allowing agents to handle two simultaneous voice contacts with independent audio streams.
- Added new Contact APIs: `contact.getContactArn()`, `contact.getInstanceDetails()`, `contact.canTransferContact()`.
- Added new VoiceConnection APIs: `voiceConnection.onParticipantHold()`, `voiceConnection.onParticipantResume()`, `voiceConnection.canResumeParticipant()`, `voiceConnection.onCanResumeParticipantUpdated()`, `voiceConnection.canSendScreenShare()`.

## [2.25.0] - 2026-02-11
- Introducing contact level auto-accept configuration that can be accessed via `contact.isAutoAcceptEnabled()` as part of the launch to support auto-accept for all channels. Learn more [here](https://docs.aws.amazon.com/connect/latest/adminguide/configure-agents.html).

## [2.24.0] - 2026-02-11
- Introducing Voice Enhancement feature. Please see [here](https://docs.aws.amazon.com/connect/latest/adminguide/audio-enhancement.html) for more details.

## [2.23.0] - 2026-02-06
- Support Citrix UCSDK 4.1 integration. Please see https://github.com/aws/connect-rtc-js release note for more details

## [2.22.3] - 2026-02-04
- Fix ACGR global signin validation and popup opener

## [2.22.2] - 2026-02-03
- Broadcasting logs to synchronize them between CCP instances

## [2.22.1] - 2026-01-21
- Add force failover API for Global Resiliency scenarios.
- Fix emission of activeCcpUrl in the failover complete event.

## [2.22.0] - 2025-12-09
- Add contact API's for Preview Dialing feature.

## [2.21.0] - 2025-11-19
- Adding support for managing session inactivity modal. Please see [here](https://docs.aws.amazon.com/connect/latest/adminguide/authentication-profiles.html#configure-session-timeouts) for more details regarding this feature.
- Adding new API to reauthenticate an agent after logging out.
- Introducing Softphone Persistent Connection

## [2.20.1] - 2025-11-13
- Updated GitHub Actions to build with Node.js versions 18.x, 20.x, and 22.x
- Fixed Voice ID, Core, and Softphone unit tests for Node.js 22.x compatibility

## [2.20.0] - 2025-11-06
- Added plugins support to enable SDK integration with StreamsJS

## [2.19.2] - 2025-10-03
- npm audit --fix for critical security updates
- updating core and global resiliency modules
- added ccpacktimout delay to popup handler

## [2.19.1] - 2025-09-19
- Added deduplication support for CustomViews applications to prevent multiple instances from running simultaneously in the same contact context. Key changes:

  - Added deduplicate boolean parameter (default: true) to control deduplication behavior
  - Enhanced contact resolution to handle both contact objects and contact ID strings consistently
  - Added state-based deduplication using contact lifecycle phases (CONNECTING, CONNECTED, ACW, etc.)
  - Improved error handling and logging for contact resolution failures
  - Logging improvements
  - Unified the contact handling code paths for better maintainability

## [2.19.0] - 2025-09-12
- Adding support for [AmazonConnectSDK](https://github.com/amazon-connect/AmazonConnectSDK) for Global Resiliency setups.

## [2.18.5] - 2025-07-29
- Add email contactType in index.d.ts
- Added more missing type definitions 
 
## [2.18.4] - 2025-05-30
Added:
- Made change to address issue getting certain information during or immediately after a CCP Global Resiliency failover.
- Add getContactAssociationId API.
- Documentation updates for Email.
- Mark agent.getState() as deprecated.

## [2.18.3] - 2025-05-21
- Update the release artifacts with the correct version number

## [2.18.2] - 2025-04-28
- Fix to remove console log message `[siteProxy]: Message came from unexpected iframe. Not a valid CCP.`

## [2.18.1] - 2025-01-28
- adding bug fixes for voice and chat

## [2.18.0]
(Deprecated)

## [2.17.0] - 2024-11-29
Added:
- Email

## [2.16.0] - 2024-11-11
Added:
- Amazon Connect Global Resiliency implementation. See Documentation-GR.md for details.

## [2.15.0] - 2024-10-22
Added:
- Screen Sharing
- File transpilation

## [2.14.6] - 2024-08-02
Added:
- typescript support for onSoftphoneSessionInit
- updated typescript definition for AttributeDictionary, SegmentAttributeDictionary, ReferenceDictionary
- typescript SYSTEM and ERROR types for AgentStateType
- Agent and Contact events subscriptions now return subscription

## [2.14.5] - 2024-08-02
Added:
- Made change to prevent more than one login popup from appearing when an embedded CCP is opened in two or more tabs.

## [2.14.4] - 2024-08-01
Added:
- Adding `AWS_WORKSPACE` as an option in `VDIPlatform`

## [2.14.3] - 2024-06-11
Updated:
- Fixed `hasAnySearchParameter` in agent-app.js
- Disabled request-storage-access by default - this was preventing search params from being passed into initApp

## [2.14.2] - 2024-06-07
Added:
- `?visual-refresh=true` is used to access CCPUI's updated UI (aka CloudScape)
- Adding typing for `getChannelContext()`

Updated:
- Updating `initApp` to allow customers to call the method with search parameters which originally wasn't a feature. This enables customers with custom workspaces to attach params such as `?visual-refresh=true` or any values they wish to pass to this url.

## [2.14.1] - 2024-03-29
Added:
- `initCCP` param to set custom ringtone for chat.
- `initCCP` param to disable task ringtone.

Updated:
- Removed local storage check for login popups that was preventing popups from opening if the browser blocked the initial popup for permissions or if the customer closed the popup.

## [2.14.0] - 2024-03-25
Added:
- Contact termination cleanup logic for embedded CustomViews widgets.

## [2.13.3] - 2024-03-20
Updated:
- Fixed `connect.core.getFrameMediaDevices` API for iframed customer apps

## [2.13.2] - 2024-03-13
Updated:
- Minor internal changes

## [2.13.1] - 2024-01-23
Added:
- Permissions for Clipboard APIs when using embedded apps
- `getAgentARN` API

## [2.13.0] - 2024-01-18
Features Introduced:
- Chat Enhanced Monitoring & Barge-In

Added functions:
- `contact.getActiveConnections`
- `contact.hasTwoActiveParticipants`
- `contact.silentMonitor`
- `contact.bargeIn`
- `chatConnection.isSilentMonitor`
- `chatConnection.isBarge`
- `chatConnection.isSilentMonitorEnabled`
- `chatConnection.isBargeEnabled`
- `chatConnection.getMonitorCapabilities`
- `chatConnection.getMonitorStatus`

## [2.12.0] - 2024-01-05
Added:
- Citrix support
- New request-storage-access customization parameters

## [2.11.0] - 2023-12-15
Added:
- API support for pausing and resuming tasks.

Updated:
- Linting changes

## [2.10.0] - 2023-12-06
Bugs Fixed:
- Since version 2.6.2., terminating Streams and re-initializing would not instantiate the event handler, causing events to not be received via event subscriptions. This has been fixed in Version 2.10.0.

Added:
- Typescript support for getMonitorCapabilities and getMonitorStatus.

Updated:
- Refreshing iFrame every ccpLoadTimeout number of seconds while waiting for the user to be authenticated.
- Documentation Updates

## [2.9.0] - 2023-11-28
Features Introduced:
- Video Calling
- SMS Chat

Updated:
- Renamed Wisdom to Amazon Q Connect
- Added optional param in initCCP for enabling earlyGum

## [2.8.0] - 2023-11-17
Features Introduced:
- Quick Responses

## [2.7.4] - 2023-10-27
Added:
- A new parameter to `storageAccess.custom` called `hideCCP`. This param is only applicable when using `mode: "custom"` for the request storage access banner and allows users to specify if CCP should be hidden after granting access whilst being able to customize the banner.

## [2.7.3] - 2023-10-17
Added:
- Typing for the `onGrant` callback in RequestStorageAccess API

## [2.7.2] - 2023-10-02
Added:
- Variable declaration for `ECHO_CANCELLATION_CHECK`.

## [2.7.1] - 2023-09-26
Added:
- Support for the RequestStorageAccess page, which allows customer to consent to Connect's use of an authentication cookie after Chrome deprecates third-party cookies. [Read More](https://docs.aws.amazon.com/connect/latest/adminguide/admin-3pcookies.html#implement-streams-upgrade)

Updated:
- request-storage-access url validation to include govcloud domains.

## [2.7.0] - 2023-09-25
Updated:
- The callback function registered via `contact.onEnded` is no longer invoked when the contact is destroyed. This fix prevents the callback from being invoked twice on `ENDED` and `DESTROYED` events.

## [2.6.9] - 2024-01-16
Updated:
- Reset RSA access state on `connect.core.terminate`, fixing event subscription.

## [2.6.8] - 2023-10-27
Added:
- A new parameter to `storageAccess.custom` called `hideCCP`. This param is only applicable when using `mode: "custom"` for the request storage access banner and allows users to specify if CCP should be hidden after granting access whilst being able to customize the banner.

## [2.6.7] - 2023-10-17
Added:
- Typing for the `onGrant` callback in RequestStorageAccess API

## [2.6.6] - 2023-09-29
Added:
- Variable declaration for `ECHO_CANCELLATION_CHECK`.

## [2.6.5] - 2023-09-26
Added:
- Support for the RequestStorageAccess page, which allows customer to consent to Connect's use of an authentication cookie after Chrome deprecates third-party cookies. [Read More](https://docs.aws.amazon.com/connect/latest/adminguide/admin-3pcookies.html#implement-streams-upgrade)

Updated:
- request-storage-access url validation to include govcloud domains.

## [2.6.1] - 2023-08-11
Updated:
- Reverted update to documentation and api regarding `barge` and `silent_monitor` connection state types

## [2.6.0] - 2023-08-10
Features Introduced:
- Introduced global resiliency APIs.

## [2.5.1] - 2023-07-17
Updated:
- `chatConnection.getConnectionToken` to use current contactId
- `ccpAckTimeout`, `ccpSynTimeout`, `ccpLoadTimeout`, and `disableEchoCancellation` definitions
- Build files

## [2.5.0] - 2023-06-06
Added:
- Adding the ability to disable echoCancellation
- Retries on polling calls for 401 or 403 errors

Updated:
- Improvements to CCP logging
- Ringtone improvements on iFrame refresh

## [2.4.13] - 2024-01-16
Updated:
- Reset RSA access state on `connect.core.terminate`, fixing event subscription.

## [2.4.12] - 2023-10-27
Added:
- A new parameter to `storageAccess.custom` called `hideCCP`. This param is only applicable when using `mode: "custom"` for the request storage access banner and allows users to specify if CCP should be hidden after granting access whilst being able to customize the banner.

## [2.4.11] - 2023-10-17
- Added typing for the `onGrant` callback in RequestStorageAccess API

## [2.4.9] - 2023-09-22
**Important**: This patched version is built off of v2.4.0.
Added:
- Support for the RequestStorageAccess page, which allows customer to consent to Connect's use of an authentication cookie after Chrome deprecates third-party cookies. [Read More](https://docs.aws.amazon.com/connect/latest/adminguide/admin-3pcookies.html#implement-streams-upgrade)

## [2.4.7] - 2023-03-31
Added:
- Typescript support for monitor and barge functions.

## [2.4.6] - 2023-03-27
Updated:
- Documentation for CustomViews.

## [2.4.5] - 2023-01-30
Updated:
- Revert the AgentDataProvider change that was introduced in 2.4.1 and caused a performance degradation.

## [2.4.4] - 2022-12-16
Updated:
- Minor README update for linked contact support with Step-by-Step guides.

## [2.4.2] - 2022-12-13
Bugs Fixed:
- Fix an issue in Streams’ Voice ID APIs that may have led to incorrect values being set against the generatedSpeakerID field in the VoiceIdResult segment of Connect Contact Trace Records (CTRs).

## [2.4.1] - 2022-12-05
Features Introduced:
- This version brings in updates that will provide enhanced monitoring experience to agents and supervisors, allowing to silently monitor multiparty calls, and if needed to barge in the call and take over control, mute agents, or drop them from the call. New APIs introduced with this feature are `isSilentMonitor`, `isBarge`, `isSilentMonitorEnabled`, `isBargeEnabled`, `isUnderSupervision`, `updateMonitorParticipantState`, `getMonitorCapabilities`, `getMonitorStatus`, `isForcedMute`.

## [2.4.0] - 2022-11-29
Features Introduced:
- Introduce Amazon Connect Step-by-step guides embedding support via `connect.agentApp.initApp`.

## [2.3.0] - 2022-08-12
Updated:
- Make StreamsJS compatible with strict mode
- Fix an issue that connect.ValueError and connect.StateError don't print error message properly

## [2.2.0] - 2022-06-08
Added functions:
* `contact.getChannelContext` method to get the channel context for the contact. See Documentation.md for more details
* `connect.core.onAuthorizationSuccess`. See Documentation.md for more details
* `connect.core.onAuthorizeRetriesExhausted` and `connect.core.onCTIAuthorizeRetriesExhausted` methods, along with some backoff logic to the retries / page reloads for the CTI and authorize apis. Please see these methods' entries in Documentation.md for more information.

Added support for Task templates APIs.

## [2.1.0] - 2022-04-19
Added functions:
* `contact.isMultiPartyConferenceEnabled` method to determine whether this contact is a softphone call and multiparty conference feature is turned on. See Documentation.md for more details
* `connect.core.onAuthorizationSuccess`. See Documentation.md for more details
* `connect.core.onAuthorizeRetriesExhausted` and `connect.core.onCTIAuthorizeRetriesExhausted` methods, along with some backoff logic to the retries / page reloads for the CTI and authorize apis. Please see these methods' entries in Documentation.md for more information.

## [2.0.0] - 2022-01-04
Removed Functions:
* `agent.onContactPending` has been removed. Please use `contact.onPending` instead.

New build system: 
* `Make` and `gulp` have been removed and `Webpack` has been added as the new build system.
* Running `npm run release` will continue to produce both `release/connect-streams.js` and `release/connect-streams-min.js` and run tests. 
* `npm run build-streams` will now produce the same files without running any tests.
* `npm run test-mocha` will just run tests and relies on the release files.
* Every command that runs a `gulp` script has been removed.
* See the README for more details

Bugs Fixed:
  - `connect.onError` now triggers. Previously, this api did not work at all. Please be aware that, if you have application logic within this function, its behavior has changed. See its entry in documentation.md for more details.
  - `initCCP` will no longer append additional embedded CCPs to the window when called multiple times. Please note that the use-case of initializing multiple CCPs with `initCCP` has never been supported by Streams, and this change has been added to prevent unpredictable behavior arising from such cases.

Features Introduced:
  - `connect.core.onIframeRetriesExhausted`: Streams now performs backoff while attempting to reload the iframed CCP. Previously, it would endlessly retry on each ACK TIMEOUT event (`connect.EventType.ACK_TIMEOUT`). Now, there are six retries, performed with exponential backoff. Once these six retries to load the embedded CCP are exhausted, no more retries will be attempted. You can subscribe a callback via the api: `connect.core.onIframeRetriesExhausted` to understand when the retries are exhausted, and take some action.

## [1.8.3] - 2024-01-16
Updated:
- Reset RSA access state on `connect.core.terminate`, fixing event subscription.

## [1.8.2] - 2023-10-27
Added:
- A new parameter to `storageAccess.custom` called `hideCCP`. This param is only applicable when using `mode: "custom"` for the request storage access banner and allows users to specify if CCP should be hidden after granting access whilst being able to customize the banner.

## [1.8.1] - 2023-09-26
Added:
- Support for the RequestStorageAccess page, which allows customer to consent to Connect's use of an authentication cookie after Chrome deprecates third-party cookies. [Read More](https://docs.aws.amazon.com/connect/latest/adminguide/admin-3pcookies.html#implement-streams-upgrade)

Updated:
- request-storage-access url validation to include govcloud domains.

## [1.8.0] - 2023-09-25
Updated:
- The callback function registered via `contact.onEnded` is no longer invoked when the contact is destroyed. This fix prevents the callback from being invoked twice on `ENDED` and `DESTROYED` events.

## [1.7.9] - 2024-01-16
Updated:
- Reset RSA access state on `connect.core.terminate`, fixing event subscription.

## [1.7.8] - 2023-10-27
Added:
- A new parameter to `storageAccess.custom` called `hideCCP`. This param is only applicable when using `mode: "custom"` for the request storage access banner and allows users to specify if CCP should be hidden after granting access whilst being able to customize the banner.

## [1.7.7] - 2023-09-26
Updated:
- request-storage-access url validation to include govcloud domain.

## [1.6.0] - 2020-12-01
Features Introduced:
  - A new media channel--tasks--has been added to Connect's offerings, alongside chat and voice. With this release, Streams, in conjunction with [TaskJS](https://github.com/amazon-connect/amazon-connect-taskjs) now supports this feature with relevant apis, etc.
  - VoiceId: You can find relevant apis for using the feature in the src/api.js file.
  - Agent App features: Connect is expanding its agent-app offering with an agent application container called Agent App. Within agent app you can embed CCP UI, Customer Profiles UI, and Amazon Q Connect UI.
  - onConnectionOpened and onConnectionClosed websocket manager apis were introduced.
