// Type definitions for Amazon Connect Streams API 1.4
// Project: https://github.com/aws/amazon-connect-streams
// Definitions by: Andy Hopper <https://github.com/andyhopp>, Marco Gonzalez <https://github.com/marcogrcr>
// TypeScript Version: 3.0
declare namespace connect {
  /**
   * A callback to receive `Agent` API object instances.
   *
   * @param agent The `Agent` API object instance.
   */
  type AgentCallback = (agent: Agent) => void;

  interface FailoverDetectedData {
    nextActiveRegion: string;
  }

  type OnFailoverDetectedCallback = (data: FailoverDetectedData) => void;

  /** Data passed to the {@link GlobalResiliency.onFailoverPending} callback. */
  interface FailoverPendingData {
    nextActiveRegion: string;
  }

  /**
   * Data passed to the {@link GlobalResiliency.onFailoverCompleted} callback.
   * Reflects the runtime payload dispatched on FAILOVER_COMPLETE.
   */
  interface FailoverCompletedData {
    activeRegion: string;
    activeCcpUrl: string;
  }

  type OnFailoverPendingCallback = (data: FailoverPendingData) => void;
  type OnFailoverCompletedCallback = (data: FailoverCompletedData) => void;
  type OnConfigureErrorCallback = (error: Error) => void;

  /**
   * A callback to receive `AgentMutedStatus` API object instances.
   *
   * @param agentMutedStatus The `AgentMutedStatus` API object instance.
   */
  type AgentMutedStatusCallback = (agentMutedStatus: AgentMutedStatus) => void;

  /**
   * A callback to receive an agent state change event.
   *
   * @param agentStateChange The agent state change event.
   */
  type AgentStateChangeCallback = (agentStateChange: AgentStateChange) => void;

  /**
   * The four possible connection health states for the agent's connection
   * to Amazon Connect backend services.
   */
  type NetworkConnectionStatus = "connected" | "connecting" | "disconnected" | "failed";

  /**
   * Enum-like constant object for referencing network connection status values.
   * Mirrors the runtime `connect.NetworkConnectionStatus` object defined in `api.js`.
   */
  const NetworkConnectionStatus: {
    readonly CONNECTED: "connected";
    readonly CONNECTING: "connecting";
    readonly DISCONNECTED: "disconnected";
    readonly FAILED: "failed";
  };

  /**
   * Payload delivered to `onNetworkConnectionStatusChanged` subscribers when the agent's
   * connection health state transitions.
   */
  interface NetworkConnectionStatusChanged {
    /** The new connection health status. */
    status: NetworkConnectionStatus;
    /** Epoch milliseconds when the status transition occurred. */
    timestamp: number;
  }

  /**
   * A callback invoked whenever the agent's connection health state changes.
   *
   * @param event The `NetworkConnectionStatusChanged` payload describing the new state.
   */
  type NetworkConnectionStatusChangedCallback = (event: NetworkConnectionStatusChanged) => void;

  /**
   * A callback to receive 'UserMediaDeviceChange' API object instances
   *
   * @param userMediaDeviceChange The 'UserMediaDeviceChange' API object instance
   */
  type UserMediaDeviceChangeCallback = (userMediaDeviceChange: UserMediaDeviceChange) => void;

  /**
   * A callback to receive 'UserBackgroundBlurChange' API object instances
   *
   * @param UserBackgroundBlurChange The 'UserBackgroundBlurChange' API object instance
   */
  type UserBackgroundBlurChangeCallback = (UserBackgroundBlurChange: UserBackgroundBlurChange) => void;

 /**
   * A callback to receive 'VoiceEnhancementModeChange' API object instances
   *
   * @param VoiceEnhancementModeChange The 'VoiceEnhancementModeChange' API object instance
   */
  type VoiceEnhancementModeChangeCallback = (voiceEnhancementModeChange: VoiceEnhancementModeChange) => void;

  /**
   * A callback to receive `SoftphoneError` errors.
   *
   * @param error A `SoftphoneError` error.
   */
  type SoftphoneErrorCallback = (error: SoftphoneError) => void;

  /**
   * A callback to receive softphone session initialization events.
   *
   * @param session The softphone session object.
   */
  type SoftphoneSessionCallback = (session: unknown) => void;

  /**
   * WebSocket manager interface for chat integration.
   */
  interface WebSocketManager {
    connect(): void;
    disconnect(): void;
    send(message: unknown): void;
    onMessage(callback: (message: unknown) => void): void;
    onOpen(callback: () => void): void;
    onClose(callback: () => void): void;
    onError(callback: (error: Error) => void): void;
  }

  type SessionExpirationInformation = {
    expiration: number;
  };

  /**
   * Callback params for onSessionExtensionError
   * 
   * isWarningActive: the agent has been inactive for X minutes and
   *  the warning modal is now present
   * errorDetails: details regarding the failure
   */
  type SessionExtensionErrorData = {
    isWarningActive: boolean;
    errorDetails: Record<string, unknown>;
  }

  /**
   * A callback to receive `SessionExpirationInformation` data
   */
  type OnExpirationWarningCallback = (sessionExpirationInformation: SessionExpirationInformation) => void;

  type OnExpirationWarningClearedCallback = () => void;

  type OnSessionExtensionErrorCallback = (SessionExtensionErrorData: SessionExtensionErrorData) => void;

  /**
   * Subscribe a method to be called when the agent is initialized.
   * If the agent has already been initialized, the call is synchronous and the callback is invoked immediately.
   * Otherwise, the callback is invoked once the first agent data is received from upstream.
   * This callback is provided with an `Agent` API object, which can also be created at any time after initialization is complete via `new connect.Agent()`.
   *
   * @param callback A callback that will receive an `Agent` API object instance.
   */
  function agent(callback: AgentCallback): Subscription;

  /**
   * A callback to receive `Contact` API object instances.
   *
   * @param contact A `Contact` API object instance.
   */
  type ContactCallback = (contact: Contact) => void;

  /** An agent's after contact work (ACW) mode for a channel. */
  type ACWMode = "ON" | "ON_DEMAND" | "OFF";

  /** An uppercase channel name, as getACWConfigurations() expects and returns. */
  type ACWChannel = "VOICE" | "CHAT" | "TASK" | "EMAIL";

  /** ACW configuration for agent-first callback contacts on the VOICE channel. */
  interface CallbackACWConfig {
    acwMode: ACWMode;
  }

  /** ACW configuration for one channel. */
  interface ChannelACWConfig {
    acwMode: ACWMode;
    /** Present only on VOICE, when a mode is configured for agent-first callback contacts. */
    callbackConfig?: CallbackACWConfig;
  }

  /** ACW configurations keyed by uppercase channel name. A channel may be absent. */
  type ACWConfigurations = Partial<Record<ACWChannel, ChannelACWConfig>>;

  /**
   * Error passed to the failure callback of contact.enableACW() and contact.disableACW(). Usually
   * an Error; a request that times out before the agent's client answers fails with a plain object.
   */
  type ACWRequestError = Error | {
    namespace?: string;
    reason?: string;
    errorKey?: string;
    details?: Record<string, unknown>;
  };

  /** Callbacks of contact.enableACW() and contact.disableACW(). */
  interface ACWRequestCallbacks {
    /** Called when the request succeeds. */
    success?: () => void;
    /** Called with the error when the request fails. */
    failure?: (err: ACWRequestError) => void;
  }

  /** Result of contact.isACWEnabled(). */
  interface ACWEnabledStatus {
    /** true when ACW is enabled for the contact. */
    enabled: boolean;
  }

  /**
   * A callback to receive `ViewContactEvent` objects.
   *
   * @param contact A `ViewContactEvent` object.
   */
  type ViewContactCallback = (contact: ViewContactEvent) => void;

  /**
   * A callback with no arguments.
   */
  type Callback = () => void;

  /**
   * Subscribe a method to be called for each newly detected agent contact.
   * Note that this function is not only for incoming contacts, but for contacts which already existed when Streams was initialized, such as from a previous agent session.
   * This callback is provided with a `Contact` API object for this contact. `Contact` API objects can also be listed from the `Agent` API by calling `agent.getContacts()`.
   *
   * @param callback A callback that will receive an `Contact` API object instance.
   */
  function contact(callback: ContactCallback): Subscription;

  /**
   * Subscribe a method to be called when the WebSocket connection fails to initialize.
   * If the WebSocket has already failed at least once in initializing, the call is
   * synchronous and the callback is invoked immediately.  Otherwise, the callback is
   * invoked once the first attempt to initialize fails.
   * 
   * @param callback A callback with no arguments
   */
  function onWebsocketInitFailure(callback: Callback): void;

  /**
   * A useful utility function for creating callback closures that bind a function to an object instance.
   *
   * @param scope The instance object to be set as the scope of the function.
   * @param method The method to be encapsulated.
   */
  function hitch<T extends (...args: any[]) => any>(scope: object, method: T): T;

  type StorageAccessCallbackData = {
    data: {
      hasAccess?: boolean;
      [key: string]: unknown;
    },
    event: string
  }
  type StorageAccessCallback = (option: StorageAccessCallbackData) => void;

  interface StorageAccessCallbacks {
    onInit?: StorageAccessCallback
    onRequest?: StorageAccessCallback
    onDeny?: StorageAccessCallback
    onGrant?: StorageAccessCallback
  }

  interface StorageAccess {
    onRequest(options: StorageAccessCallbacks): { unsubscribe: Function }
  }

  const storageAccess: StorageAccess;

  /**
   * EventBus interface for handling events and subscriptions
   */
  interface EventBus {
    /** Subscribe to an event with a callback function */
    subscribe(eventName: string, callback: Function): Subscription;
    
    /** Subscribe to all events with a callback function */
    subscribeAll(callback: Function): Subscription;
    
    /** Trigger an event with optional data */
    trigger(eventName: string, data?: unknown): void;
    
    /** Unsubscribe all listeners */
    unsubscribeAll(): void;
  }

  interface Core {
    /**
     * Integrates with Amazon Connect by loading the pre-built CCP located at `ccpUrl` into an iframe and placing it into the `container` provided.
     * API requests are funneled through this CCP and agent and contact updates are published through it and made available to your JS client code.
     *
     * @param container The DOM element to place the CCP.
     * @param options The CCP init options.
     */
    initCCP(container: HTMLElement, options: InitCCPOptions): void;

    /**
     * Gets the global event bus for subscribing to and triggering events.
     * This is the main event system used throughout Amazon Connect Streams.
     */
    getEventBus(): EventBus;

    /**
     * Subscribes a callback function to be called when the agent authorization api succeeds.
     */
    onAuthorizeSuccess(f: Function): Subscription;

    /**
     * Subscribes a callback function to be called when the connect.EventType.IFRAME_RETRIES_EXHAUSTED event is triggered.
     *
     * @param f The callback function.
     */
    onIframeRetriesExhausted(f: Function): Subscription;

    /**
     * Subscribes a callback function to be called when multiple authorization-type CTI API failures have happened.
     * After this event occurs, streams will not try to re-authenticate the user when more CTI API authorization-type (401) failures happen.
     * Note that CTI APIs are the agent, contact, and connection apis (specifically, those listed under the `connect.ClientMethods` enum).
     * Therefore, it may be prudent to indicate to the agent that there is a problem related to authorization.
     *
     * @param f The callback function.
     */
    onCTIAuthorizeRetriesExhausted(f: Function): Subscription;

    /**
     * Subscribes a callback function to be called when multiple agent authorization api failures have happened.
     * After this event occurs, streams will not try to redirect the user to login when more agent authorization api failures happen.
     * Therefore, it may be prudent to indicate to the agent that there is a problem related to authorization.
     *
     * @param f The callback function.
     */
    onAuthorizeRetriesExhausted(f: Function): Subscription;

    /**
     * Terminates Amazon Connect Streams. Removing any subscription methods that have been called.
     * The CCP iframe will not be removed though, so you'll have to manually remove it.
     */
    terminate(): void;

    /**
     * Changes the currently selected contact in the CCP user interface.
     * Useful when an agent handles more than one concurrent chat.
     *
     * @param contactId The contact ID.
     */
    viewContact(contactId: string): void;

    /**
     * Subscribes a callback that starts whenever the currently selected contact on the CCP changes.
     * The callback is called when the contact changes in the UI (i.e. via `click` events) or via `connect.core.viewContact()`.
     *
     * @param callback A callback that will receive a `ViewContactEvent` object.
     */
    onViewContact(callback: ViewContactCallback): Subscription;

    /**
     * Subscribes a callback that starts whenever authentication fails (e.g. SAML authentication).
     *
     * @param callback A callback that will start whenever authentication fails.
     */
    onAuthFail(callback: SuccessFailCallback): Subscription;

    /**
     * Subscribes a callback that starts whenever authorization fails (i.e. access denied).
     *
     * @param callback A callback that will start whenever access is denied.
     */
    onAccessDenied(callback: SuccessFailCallback): Subscription;

    /**
     * Gets the `WebSocket` manager.
     * This method is only used when integrating with `amazon-connect-chatjs`.
     */
    getWebSocketManager(): WebSocketManager;

    /**
     * Subscribes a callback that starts whenever a new webrtc session is created. Used for handling the rtc session stats.
    
     *
     * @param callback A callback that will start whenever a new webrtc session is created.
     */
    onSoftphoneSessionInit(callback: SoftphoneSessionCallback): Subscription;

    /**
     * Subscribes a callback that executes when the CCP initialization is completed.
     *
     * @param callback A callback that will execute when the CCP initialization is completed.
     */
    onInitialized(callback: Callback): Subscription;

    /**
    * Returns a promise that is resolved with the list of media devices from iframe.
    *
    * @param timeout A timeout for the request in milliseconds.
    */
    getFrameMediaDevices(timeout: number): Promise<MediaDeviceInfo[]>;

    /**
     * Global upstream conduit for external use.
     *
     */
    upstream?: object | null;

    /**
     * Configuration to be passed to SDK Client
     *
     */
    getSDKClientConfig(): { provider: unknown };
  }

  interface GlobalResiliency {
    /**
     * Subscribes a callback function to be called when a failover is pending, but has not yet been completed.
     *
     * @param f A callback that will receive a `FailoverPendingData` object.
     */
    onFailoverPending(f: OnFailoverPendingCallback): Subscription;

    /**
     * Subscribes a callback function to be called when a failover has been detected.
     *
     * @param callback A callback that will receive a `FailoverDetectedData` object.
     */
    onFailoverDetected(callback: OnFailoverDetectedCallback): Subscription;

    /**
     * Subscribes a callback function to be called when the failover to another region has completed.
     *
     * @param f A callback that will receive a `FailoverCompletedData` object.
     */
    onFailoverCompleted(f: OnFailoverCompletedCallback): Subscription;

    /**
     * Subscribes a callback function to be called when there is an error setting up Global Resiliency
     *
     * @param f A callback that will receive the `Error` describing the failure.
     */
    onConfigureError(f: OnConfigureErrorCallback): Subscription;

    /**
     * Get the active region for Global Resiliency, i.e. 'us-west-2'.
     *
     * Returns the cached active region string, or `null`/`undefined` when no
     * active region is known yet (e.g. before Global Resiliency initializes).
     */
    getActiveRegion(): string | null | undefined;
  }

  const globalResiliency: GlobalResiliency;

  enum EventType {
    ACKNOWLEDGE = 'acknowledge',
    ACK_TIMEOUT = 'ack_timeout',
    INIT = 'init',
    API_REQUEST = 'api_request',
    API_RESPONSE = 'api_response',
    AUTH_FAIL = 'auth_fail',
    ACCESS_DENIED = 'access_denied',
    CLOSE = 'close',
    CONFIGURE = 'configure',
    LOG = 'log',
    MASTER_REQUEST = 'master_request',
    MASTER_RESPONSE = 'master_response',
    SYNCHRONIZE = 'synchronize',
    TERMINATE = 'terminate',
    TERMINATED = 'terminated',
    SEND_LOGS = 'send_logs',
    RELOAD_AGENT_CONFIGURATION = 'reload_agent_configuration',
    BROADCAST = 'broadcast',
    API_METRIC = 'api_metric',
    CLIENT_METRIC = 'client_metric',
    SOFTPHONE_STATS = 'softphone_stats',
    SOFTPHONE_REPORT = 'softphone_report',
    CLIENT_SIDE_LOGS = 'client_side_logs',
    SERVER_BOUND_INTERNAL_LOG = 'server_bound_internal_log',
    MUTE = 'mute',
    IFRAME_STYLE = 'iframe_style',
    IFRAME_RETRIES_EXHAUSTED = 'iframe_retries_exhausted',
    UPDATE_CONNECTED_CCPS = 'update_connected_ccps',
    OUTER_CONTEXT_INFO = 'outer_context_info',
    MEDIA_DEVICE_REQUEST = 'media_device_request',
    MEDIA_DEVICE_RESPONSE = 'media_device_response',
    TAB_ID = 'tab_id',
    AUTHORIZE_SUCCESS = 'authorize_success',
    AUTHORIZE_RETRIES_EXHAUSTED = 'authorize_retries_exhausted',
    CTI_AUTHORIZE_RETRIES_EXHAUSTED = 'cti_authorize_retries_exhausted',
    CLICK_STREAM_DATA = 'click_stream_data',
    SET_QUICK_GET_AGENT_SNAPSHOT_FLAG = 'set_quick_get_agent_snapshot_flag',
    API_PROXY = 'api_proxy',
    API_PROXY_REQUEST = 'api_proxy_request',
    API_PROXY_RESPONSE = 'api_proxy_response'
  }

  const core: Core;

  interface AgentApp {
    /** Alias for connect.core.initCCP */
    initCCP(container: HTMLElement, options: InitCCPOptions): void;
    /** Waits for CCP to load to begin iframe communication. */
    initAppCommunication(iframeId: string, endpoint: string): void;
    /** Registers the app to the registry and initializes it. */
    initApp(appName: string, containerId: string, appUrl: string, config?: AppOptions): void;
    /** Destoys the app by calling the destroy method defined in the app registry. */
    stopApp(): void;
    /** Memoizes app data along with start and stop functions. */
    AppRegistry: AppRegistry;
  }

  const agentApp: AgentApp;

  interface AppOptions {
    /** Optional CCP configuration that overrides and gets merged with defaults. */
    ccpParams?: OptionalInitCCPOptions;
    /** Optional CustomViews configuration */
    customViewsParams?: OptionalCustomViewsOptions;
    /** Optional inline styling for the app iframe. */
    style?: string;
  }

  interface AppRegistry {
    /** Saves app data to memory. */
    register(appName: string, config: AppRegistryOptions, containerDOM: HTMLElement): void;
    /** Initializes the app by calling the init method defined in the creator. */
    start(appName: string, creator: AppCreator): void;
    /** Destoys the app by calling the destroy method defined in the creator. */
    stop(): void;
  }

  type AppCreator = (moduleData: AppData) => AppMethods;

  type AppData = {
    containerDOM: HTMLElement;
    endpoint: string;
    style?: string;
    instance?: AppMethods;
  }

  interface AppMethods {
    init(): void;
    destroy(): void;
  }

  interface AppRegistryOptions {
    /** This is the page you would normally navigate to in order to use the app in a standalone page. */
    endpoint: string;
    /** An optional string to supply inline styling for the iframe. */
    style?: string;
  }

  interface ViewContactEvent {
    /** The ID of the viewed contact. */
    contactId: string;
  }

  type StorageAccessParameters = {
    /** Defines whether to use a customized request access banner or default connect branded banner*/
    mode?: 'default' | 'custom';
    /** opt out from storage access flow */
    canRequest?: boolean;
    /** incase of CCP URL being the SSO URL, use this to pass the connect instance URL, example https://test.my.connect.aws, where test being the instance alias */
    instanceUrl?: string;
    /** customize style of the custom request access/deny banner, only works for mode "custom" */
    style?: {
      'font-family': string;
      'primary-color': string;
      'primary-button-hover-color': string;
      'link-color': string;
      'banner-box-shadow': string;
      'banner-margin': string;
      'border-radius': string;
      'banner-header-color': string;
      'banner-title-color': string;
      'banner-request-access-description-color': string;
      'banner-request-deny-description-color': string;
      'banner-request-access-background': string;
      'banner-request-deny-background': string;
      'banner-icon-display': string;
      'banner-request-access-icon-color': string;
      'banner-request-deny-icon-color': string;
      'line-height': string;
      'header-font-size': string;
      'bold-font-weight': string;
      'banner-description-font-size': string;
    };
    /** Customize messaging on the request/deny banners */
    custom?: {
      /** 
      * provides users the option to specify whether or not to hide CCP Iframe upon granting access when using custom mode
      * @default true
      */
      hideCCP?: boolean;
      header?: string;
      title?: string;
      accessBannerDescription?: string;
      denyBannerDescription?: string;
      accessBannerButtonText?: string;
      denyBannerButtonText?: string;
      accessBannerLearnMoreUrl?: string;
      denyBannerLearnMoreUrl?: string;
      accessBannerLearnMoreText?: string;
      denyBannerLearnMoreText?: string;
      // pop up customization
      popupTitle?: string;
      popupBannerDescription?: string;
      popupBannerLearnMoreText?: string;
      popupBannerButtonText?: string;
      // popup prompt customization
      promptBannerTitle?: string;
      promptBannerDescription?: string;
      promptBannerButtonText?: string;
    };
  };

  interface SoftPhoneOptions {
    /**
     * Normally, the softphone microphone and speaker components are not allowed to be hosted in an iframe.
     * This is because the softphone must be hosted in a single window or tab.
     * The window hosting the softphone session must not be closed during the course of a softphone call or the call will be disconnected.
     * If `allowFramedSoftphone` is `true`, the softphone components will be allowed to be hosted in this window or tab.
     */
    readonly allowFramedSoftphone?: boolean;

    /** This option allows you to completely disable the built-in ringtone audio that is played when a call is incoming. */
    readonly disableRingtone?: boolean;

    /** If the ringtone is not disabled, this allows for overriding the ringtone with any browser-supported audio file accessible by the user. */
    readonly ringtoneUrl?: string;

    /** Disable Echo Cancellation */
    readonly disableEchoCancellation?: boolean;

    /** Disable storing softphone parameters in local storage */
    readonly disableStoringParamsInLocalStorage?: boolean;

    /**
     * Currently video call can only be in one single window or tab.
     * If `allowFramedVideoCall` is true, the Contact Control Panel will handle video calling in this window or tab.
     * @default false
     */
    readonly allowFramedVideoCall?: boolean;

    /**
     * Currently it is recommended to enable screen share button on only one CCP in one single window or tab.
     * If `allowFramedScreenSharing` is true, the Contact Control Panel will display the screen share button on that window or tab.
     * @default false
     */
    readonly allowFramedScreenSharing?: boolean;

    /**
     * If true, when agent clicks on screen sharing button in embedded CCP, it will launch the screen sharing app in a
     * separate window.
     * @default false
     */
    readonly allowFramedScreenSharingPopUp?: boolean;

    /**
     * VDI platform type for virtual desktop interface integrations.
     * Supported values: `VDIPlatformType.CITRIX`, `VDIPlatformType.CITRIX_413`, `VDIPlatformType.AWS_WORKSPACE`, `VDIPlatformType.OMNISSA`.
     */
    readonly VDIPlatform?: string;

    /**
     * If `true` or not provided, CCP will capture the agent’s browser microphone media stream before the contact arrives to reduce the call setup latency.
     * If `false`, CCP will only capture agent media stream after the contact arrives.
     * @default true
     */
    readonly allowEarlyGum?: boolean;

    /**
     * If `true`, enables extended persistent connection support when using `RtcPeerConnectionManagerV2`.
     * @default false
     */
    readonly allowExtendedPersistentConnection?: boolean;
  }

  interface ChatOptions {
    /** This option allows you to completely disable the built-in ringtone audio that is played when a chat is incoming. */
    readonly disableRingtone?: boolean;

    /** If the ringtone is not disabled, this allows for overriding the ringtone with any browser-supported audio file accessible by the user. */
    readonly ringtoneUrl?: string;
  }

  interface TaskOptions {
    /** This option allows you to completely disable the built-in ringtone audio that is played when a task is incoming. */
    readonly disableRingtone?: boolean;

    /** If the ringtone is not disabled, this allows for overriding the ringtone with any browser-supported audio file accessible by the user. */
    readonly ringtoneUrl?: string;
  }

  interface EmailOptions {
    /** This option allows you to completely disable the built-in ringtone audio that is played when an email is incoming. */
    readonly disableRingtone?: boolean;

    /** If the ringtone is not disabled, this allows for overriding the ringtone with any browser-supported audio file accessible by the user. */
    readonly ringtoneUrl?: string;
  }

  interface AutoAcceptToneOption {
    /** This option allows you to completely disable the built-in audio that is played when a contact is auto-accepted. */
    readonly disableRingtone?: boolean;

    /** If the ringtone is not disabled, this allows for overriding the ringtone with any browser-supported audio file accessible by the user. */
    readonly ringtoneUrl?: string;
  }

  interface LoginOptions {
    /*
    * Whether to open the login popup again after the agent logs out.
    */
    disableAuthPopupAfterLogout?: boolean,
    /*
    * Whether to auto close the login prompt.
    */
    autoClose?: boolean,
    /*
    * The height of the login prompt window.
    */
    height?: number,
    /*
    * The width of the login prompt window.
    */
    width?: number,
    /*
    * The top of the login prompt window.
    */
    top?: number,
    /*
    * The left of the login prompt window.
    */
    left?: number
  }

  interface PageOptions {
    /**
     * If `true`, the settings tab will display a section for configuring audio input and output devices for the agent's local machine.
     * If `false`, or if `pageOptions` is not provided, the agent will not be able to change audio device settings from the settings tab.
     */
    readonly enableAudioDeviceSettings?: boolean;

    /**
     * If `true`, the settings tab will display a section for configuring video input devices for the agent's local machine.
     * If `false`, or if `pageOptions` is not provided, the agent will not be able to change video device settings from the settings tab.
     */
    readonly enableVideoDeviceSettings?: boolean;

    /**
     * If `true`, or if `pageOptions` is not provided, the settings tab will display a section for configuring the agent's phone type and deskphone number.
     * If `false`, the agent will not be able to change the phone type or deskphone number from the settings tab.
     */
    readonly enablePhoneTypeSettings?: boolean;

    /** Specifies whether to show the inactivity modal in embedded CCP use cases.
     * @default true
     */
    readonly showInactivityModal?: boolean;
  }

  interface InitCCPOptions {
    /**
     * The URL of the CCP.
     * This is the page you would normally navigate to in order to use the CCP in a standalone page, it is different for each instance.
     */
    readonly ccpUrl: string;

    /**
     * The URL for the secondary region of the CCP in your traffic distribution group.
     * Required when `enableGlobalResiliency` is `true`.
     */
    readonly secondaryCCPUrl?: string;

    /**
     * Set to `true` to activate the Global Resiliency feature in Streams.
     * When enabled, `secondaryCCPUrl` and `loginUrl` must also be provided.
     */
    readonly enableGlobalResiliency?: boolean;

    /**
     * Amazon connect instance region. Only required for chat channel.
     * @example "us-west-2"
     */
    readonly region?: string;

    /**
     * Set to `false` to disable the login popup which is shown when the user's authentication expires.
     * @default true
     */
    readonly loginPopup?: boolean;

    /**
     * Options to open login popup in a new window instead of a new tab. If loginPopup is set to
     * `false`, these options will be ignored.
     */
    readonly loginOptions?: LoginOptions;

    /**
     * Set to `true` in conjunction with the `loginPopup` parameter to automatically close the login
     * Popup window once the authentication step has completed. If the login page opened in a new
     * tab, this parameter will also auto-close that tab.
     * @default false
     */
    readonly loginPopupAutoClose?: boolean;

    /** Allows custom URL to be used to initiate the ccp, as in the case of SAML authentication. */
    readonly loginUrl?: string;

    /** Allows you to specify some settings surrounding the softphone feature of Connect. */
    readonly softphone?: SoftPhoneOptions;

    /** Allows you to specify ringtone settings for Chat. */
    readonly chat?: ChatOptions;

    /** Allows you to specify ringtone settings for Task. */
    readonly task?: TaskOptions;

    /** Allows you to specify ringtone settings for Email. */
    readonly email?: EmailOptions;

    /** Allows you to specify ringtone settings for AutoAccept enabled contacts. */
    readonly autoAcceptTone?: AutoAcceptToneOption;

    /**
     * Allows you to customize the title attribute of the CCP iframe.
     * @example "Contact Control Panel"
     */
    readonly iframeTitle?: string;

    /** Allows you to configure which configuration sections are displayed in the settings tab. **/
    readonly pageOptions?: PageOptions;

    /** A timeout in ms that indicates how long streams will wait for the iframed CCP to respond to its SYNCHRONIZE event emissions. These happen continuously from the first time initCCP is called. They should only appear when there is a problem that requires a refresh or a re-login */
    readonly ccpAckTimeout?: number;

    /** A timeout in ms that indicates how long streams will wait to send a new SYNCHRONIZE event to the iframed CCP. These happens continuously from the first time initCCP is called. */
    readonly ccpSynTimeout?: number;

    /** A timeout in ms that indicates how long streams will wait for the initial ACKNOWLEDGE event from the shared worker while the CCP is still standing itself up. */
    readonly ccpLoadTimeout?: number;

    /** used for request storage access implementations */
    readonly storageAccess?: StorageAccessParameters;

    /** used to associate an existing AmazonConnectProvider */
    readonly provider?: InstanceType<{ new (...args: any[]): any }>;

    /** 
     * Logging configuration options for Amazon Connect Streams.
     * 
     * @example
     * logConfig: {
     *   logLevel: connect.LogLevel.ERROR,    // File logging level
     *   echoLevel: connect.LogLevel.INFO     // Console logging level
     * }
     */
    readonly logConfig?: {
      /**
       * The log level for file logging (available in download log file).
       * Must be a valid LogLevel enum value.
       * If not specified, defaults to LogLevel.INFO.
       * 
       * @example connect.LogLevel.ERROR
       */
      readonly logLevel?: LogLevel;

      /**
       * The echo level for console logging output.
       * Must be a valid LogLevel enum value.
       * If not specified, defaults to LogLevel.WARN.
       * 
       * @example connect.LogLevel.INFO
       */
      readonly echoLevel?: LogLevel;
    };
    /** 
     * Plugin functions to extend the AmazonConnectProvider capabilities.
     * 
     * Plugins are functions that receive the provider's prototype and can add new methods,
     * modify existing ones, or enhance functionality. Each plugin function is called during
     * provider initialization and can return the modified prototype or undefined.
     * 
     * Can be a single plugin function or an array of plugin functions.
     * 
     * @example
     * // Single plugin
     * plugins: (prototype) => {
     *   prototype.customMethod = () => "Hello from plugin";
     *   return prototype;
     * }
     * 
     * @example  
     * // Multiple plugins
     * plugins: [
     *   (prototype) => { prototype.feature1 = () => "Feature 1"; },
     *   (prototype) => { prototype.feature2 = () => "Feature 2"; }
     * ]
     */
    readonly plugins?: (providerPrototype: any) => any | ((providerPrototype: any) => any)[];
  }

  interface TerminateCustomViewOptions {
    /** Will deconstruct the application iframe and clear its id in the AppRegistry, freeing the namespace of the applications id. Default is true */
    readonly resolveIframe: boolean;

    /** Timeout in ms. The amount of time to wait for the DOM to resolve and clear the iframe if resolveIframe is true. Default is 5000 */
    readonly timeout?: number;

    /** Whether or not to hide the iframe while it waits resolve and clear the DOM. Default is true. */
    readonly hideIframe?: boolean;
  }

  interface OptionalCustomViewsOptions {
    /**
     * Attaches the contact to the customviews application, can be a contact object or contactId. 
     * WARNING: IF YOU USE A CONTACTID OR DO NOT PROVIDE THIS PARAMETER AT ALL THEN DISABLEAUTODESTROY IS TRUE BY DEFAULT AND YOU MUST USE
     * CONNECT.CORE.TERMINATECUSTOMVIEW() TO END THE LIFECYCLE OF THE CUSTOMVIEWS BEFORE CLOSING THE IFRAME. 
     */
    readonly contact?: Contact | string;

    /**
     * Designate the Step by step guide's contactFlowId that the CustomViews application will launch. 
     */
    readonly contactFlowId?: string

    /**
     * Attaches a suffix to the customviews application iframe id. This id will be formed as customviews{iframeSuffix}.
     * Useful for instantiating multiple customviews applications in a single page.
     */
    readonly iframeSuffix?: string;

    /**
     * Disables automatic teardown of the CustomViews-launched contact and the corresponding CustomViews widget
     * WARNING: NOT PROPERLY TERMINATING A CUSTOMVIEW WITH CONNECT.CORE.TERMINATECUSTOMVIEW()
     * BEFORE DESTROYING YOUR IFRAME CONTEXT WILL CAUSE THE CUSTOMVIEW TO COUNT AGAINST YOUR CHAT CONCURRENCY
     * UNTIL IT IS TERMINATED BY THE DEFAULT CHAT TIMEOUT.
     */
    readonly disableAutoDestroy?: boolean;

    /**
     * Options for adjusting the the auto-teardown behavior around the iframe
     */
    readonly terminateCustomViewOptions?: TerminateCustomViewOptions

    /** deduplicate (boolean, default: true):
        * When true, enables deduplication by using the contact's current state (e.g., 'CONNECTED', 'ACW')—or 'DEFAULT' if unavailable—as the identifier
        * in duplicateCustomViewsAppId. This ensures only one guide instance per contact state. When false, bypasses deduplication by assigning a special
        * identifier, resulting in a fresh guide instantiation on every call.
        */
    readonly deduplicate?: boolean
  }

  interface OptionalInitCCPOptions {
    /**
     * Amazon connect instance region. Only required for chat channel.
     * @example "us-west-2"
     */
    readonly region?: string;

    /**
     * Set to `false` to disable the login popup which is shown when the user's authentication expires.
     * @default true
     */
    readonly loginPopup?: boolean;

    /**
     * Options to open login popup in a new window instead of a new tab. If loginPopup is set to
     * `false`, these options will be ignored.
     */
    readonly loginOptions?: LoginOptions;

    /**
     * Set to `true` in conjunction with the `loginPopup` parameter to automatically close the login
     * Popup window once the authentication step has completed. If the login page opened in a new
     * tab, this parameter will also auto-close that tab.
     * @default false
     */
    readonly loginPopupAutoClose?: boolean;

    /** Allows custom URL to be used to initiate the ccp, as in the case of SAML authentication. */
    readonly loginUrl?: string;

    /** Allows you to specify some settings surrounding the softphone feature of Connect. */
    readonly softphone?: SoftPhoneOptions;

    /** Allows you to specify ringtone settings for Chat. */
    readonly chat?: ChatOptions;

    /** Allows you to specify ringtone settings for Email. */
    readonly email?: EmailOptions;

    /** Allows you to configure which configuration sections are displayed in the settings tab. */
    readonly pageOptions?: PageOptions;

    /** A timeout in ms that indicates how long streams will wait for the iframed CCP to respond to its SYNCHRONIZE event emissions. These happen continuously from the first time initCCP is called. They should only appear when there is a problem that requires a refresh or a re-login */
    readonly ccpAckTimeout?: number;

    /** A timeout in ms that indicates how long streams will wait to send a new SYNCHRONIZE event to the iframed CCP. These happens continuously from the first time initCCP is called. */
    readonly ccpSynTimeout?: number;

    /** A timeout in ms that indicates how long streams will wait for the initial ACKNOWLEDGE event from the shared worker while the CCP is still standing itself up. */
    readonly ccpLoadTimeout?: number;
  }

  /** This enumeration lists the different types of agent states. */
  enum AgentStateType {
    /** The agent state hasn't been initialized yet. */
    INIT = "init",

    /** The agent is in a state where they can be routed contacts. */
    ROUTABLE = "routable",

    /** The agent is in a state where they cannot be routed contacts. */
    NOT_ROUTABLE = "not_routable",

    /** The agent is offline. */
    OFFLINE = "offline",

    /** The agent is in a system state. */
    SYSTEM = "system",

    /** The agent is in a error state. */
    ERROR = "error",
  }

  enum AgentAvailStates {
    INIT = "Init",
    BUSY = "Busy",
    AFTER_CALL_WORK = "AfterCallWork",
    CALLING_CUSTOMER = "CallingCustomer",
    DIALING = "Dialing",
    JOINING = "Joining",
    PENDING_AVAILABLE = "PendingAvailable",
    PENDING_BUSY = "PendingBusy",
  }

  enum AgentErrorStates {
    ERROR = "Error",
    AGENT_HUNG_UP = "AgentHungUp",
    BAD_ADDRESS_AGENT = "BadAddressAgent",
    BAD_ADDRESS_CUSTOMER = "BadAddressCustomer",
    DEFAULT = "Default",
    FAILED_CONNECT_AGENT = "FailedConnectAgent",
    FAILED_CONNECT_CUSTOMER = "FailedConnectCustomer",
    INVALID_LOCALE = "InvalidLocale",
    LINE_ENGAGED_AGENT = "LineEngagedAgent",
    LINE_ENGAGED_CUSTOMER = "LineEngagedCustomer",
    MISSED_CALL_AGENT = "MissedCallAgent",
    MISSED_CALL_CUSTOMER = "MissedCallCustomer",
    MULTIPLE_CCP_WINDOWS = "MultipleCcpWindows",
    REALTIME_COMMUNICATION_ERROR = "RealtimeCommunicationError",
  }

  enum AgentEvents {
    INIT = 'init',
    UPDATE = 'update',
    REFRESH = 'refresh',
    ROUTABLE = 'routable',
    NOT_ROUTABLE = 'not_routable',
    PENDING = 'pending',
    CONTACT_PENDING = 'contact_pending',
    OFFLINE = 'offline',
    ERROR = 'error',
    SOFTPHONE_ERROR = 'softphone_error',
    WEBSOCKET_CONNECTION_LOST = 'websocket_connection_lost',
    WEBSOCKET_CONNECTION_GAINED = 'websocket_connection_gained',
    STATE_CHANGE = 'state_change',
    ACW = 'acw',
    MUTE_TOGGLE = 'mute_toggle',
    LOCAL_MEDIA_STREAM_CREATED = 'local_media_stream_created',
    ENQUEUED_NEXT_STATE = 'enqueued_next_state',
    CLEARED_NEXT_STATE = 'cleared_next_state',
  }

  /** This enumeration lists the different types of endpoints. */
  enum EndpointType {
    /** An endpoint pointing to a phone number. */
    PHONE_NUMBER = "phone_number",

    /** An endpoint pointing to an agent in the same instance. */
    AGENT = "agent",

    /** An endpoint pointing to a queue call flow in the same instance. */
    QUEUE = "queue",
  }

  enum ReferenceType {
    URL = "URL",
  }

  /** Lists the different types of connections. */
  enum ConnectionType {
    /** The agent connection. */
    AGENT = "agent",

    /** An inbound connection, usually representing an inbound call. */
    INBOUND = "inbound",

    /** An outbound connection, representing either an outbound call or additional connection added to the contact. */
    OUTBOUND = "outbound",

    /** A special connection type representing a manager listen-in session. */
    MONITORING = "monitoring",
  }

  /** An enumeration listing the different states that a connection can have. */
  enum ConnectionStateType {
    /** The connection has not yet been initialized. */
    INIT = "init",

    /** The connection is being initialized. */
    CONNECTING = "connecting",

    /** The connection is connected to the contact. */
    CONNECTED = "connected",

    /** The connection is connected but on hold. */
    HOLD = "hold",

    /** The connection is no longer connected to the contact. */
    DISCONNECTED = "disconnected",

    /** The connection is in silent monitor mode */
    SILENT_MONITOR = "silent_monitor",

    /** The connection is in barge mode */
    BARGE = "barge"
  }

  enum ContactEvents {
    INIT = "init",
    REFRESH = "refresh",
    DESTROYED = "destroyed",
    INCOMING = "incoming",
    PENDING = "pending",
    CONNECTING = "connecting",
    CONNECTED = "connected",
    MISSED = "missed",
    ACW = "acw",
    VIEW = "view",
    ENDED = "ended",
    ERROR = "error",
    ACCEPTED = "accepted",
    PAUSED = "paused"
  }

  /** An enumeration listing the different high-level states that a contact can have. */
  enum ContactStateType {
    /** Indicates the contact is being initialized. */
    INIT = "init",

    /**
     * Indicates that the contact is incoming and is waiting for acceptance.
     * This state is skipped for `ContactType.VOICE` contacts but is essential for `ContactType.QUEUE_CALLBACK` contacts.
     */
    INCOMING = "incoming",

    /** Indicates the contact is pending. */
    PENDING = "pending",

    /**
     * Indicates that the contact is currently connecting.
     * For `ContactType.VOICE` contacts, this is when the user will accept the incoming call.
     * For all other types, the contact will be accepted during the `ContactStateType.INCOMING` state.
     */
    CONNECTING = "connecting",

    /** Indicates the contact is connected. */
    CONNECTED = "connected",

    /** Indicates the contact timed out before the agent could accept it. */
    MISSED = "missed",

    /** Indicates the contact is rejected */
    REJECTED = "rejected",

    /** Indicates the contact is in an error state. */
    ERROR = "error",

    /** Indicates the contact has ended. */
    ENDED = "ended",

    /** Indicates the contact is paused */
    PAUSED = 'paused'
  }

  enum CONTACT_ACTIVE_STATES {
    INCOMING = "incoming",
    PENDING = "pending",
    CONNECTING = "connecting",
    CONNECTED = "connected",
  }

  /** This enumeration lists all of the contact types supported by Connect Streams. */
  enum ContactType {
    /** Normal incoming and outgoing voice calls. */
    VOICE = "voice",

    /**
     * Special outbound voice calls which are routed to agents before being placed.
     * For more information about how to setup and use queued callbacks, see the Amazon Connect user documentation.
     */
    QUEUE_CALLBACK = "queue_callback",

    /** Chat contact. */
    CHAT = "chat",

    /** Task contact. */
    TASK = "task",

    /** Email contact. */
    EMAIL = "email",
  }

  /** This enumeration lists the different types of VDI Platform supported. */
  enum VDIPlatformType {
    /** Citrix. */
    CITRIX = "CITRIX",
    AWS_WORKSPACE = "AWS_WORKSPACE",
    OMNISSA = "OMNISSA",
    CITRIX_413 = "CITRIX_413",
    AZURE = "AZURE",
  }

  /** This enumeration lists the different types of contact channels. */
  enum ChannelType {
    /** A voice contact. */
    VOICE = "VOICE",

    /** A chat contact. */
    CHAT = "CHAT",

    /** A task contact. */
    TASK = "TASK",
  }

  enum MediaType {
    SOFTPHONE = "softphone",
    CHAT = "chat",
    TASK = "task",
    EMAIL = "email",
  }

  enum SoftphoneCallType {
    AUDIO_VIDEO = "audio_video",
    VIDEO_ONLY = "video_only",
    AUDIO_ONLY = "audio_only",
    NONE = "none",
  }

  enum SoftphoneErrorTypes {
    UNSUPPORTED_BROWSER = "unsupported_browser",
    MICROPHONE_NOT_SHARED = "microphone_not_shared",
    SIGNALLING_HANDSHAKE_FAILURE = "signalling_handshake_failure",
    SIGNALLING_CONNECTION_FAILURE = "signalling_connection_failure",
    ICE_COLLECTION_TIMEOUT = "ice_collection_timeout",
    USER_BUSY_ERROR = "user_busy_error",
    WEBRTC_ERROR = "webrtc_error",
    REALTIME_COMMUNICATION_ERROR = "realtime_communication_error",
    VDI_STRATEGY_NOT_SUPPORTED = "vdi_strategy_not_supported",
    VDI_REDIR_NOT_SUPPORTED = "vdi_redir_not_supported",
    OTHER = "other",
  }

  enum ClickType {
    ACCEPT = "Accept",
    REJECT = "Reject",
    HANGUP = "Hangup",
  }

  enum CTIExceptions {
    ACCESS_DENIED_EXCEPTION = "AccessDeniedException",
    INVALID_STATE_EXCEPTION = "InvalidStateException",
    BAD_ENDPOINT_EXCEPTION = "BadEndpointException",
    INVALID_AGENT_ARNEXCEPTION = "InvalidAgentARNException",
    INVALID_CONFIGURATION_EXCEPTION = "InvalidConfigurationException",
    INVALID_CONTACT_TYPE_EXCEPTION = "InvalidContactTypeException",
    PAGINATION_EXCEPTION = "PaginationException",
    REFRESH_TOKEN_EXPIRED_EXCEPTION = "RefreshTokenExpiredException",
    SEND_DATA_FAILED_EXCEPTION = "SendDataFailedException",
    UNAUTHORIZED_EXCEPTION = "UnauthorizedException",
  }

  enum MonitoringMode {
    SILENT_MONITOR = "SILENT_MONITOR",
    BARGE = "BARGE"
  }

  enum MasterTopics {
    LOGIN_POPUP = 'loginPopup',
    SEND_LOGS = 'sendLogs',
    SOFTPHONE = 'softphone',
    RINGTONE = 'ringtone',
    METRICS = 'metrics',
  }

  enum VideoCapability {
    SEND = "SEND"
  }

  enum ScreenShareCapability {
    SEND = "SEND"
  }

  enum ContactInitiationMethod {
    INBOUND = "inbound",
    OUTBOUND = "outbound",
    TRANSFER = "transfer",
    QUEUE_TRANSFER = "queue_transfer",
    CALLBACK = "callback",
    API = "api",
    DISCONNECT = "disconnect",
    WEBRTC_API = "webrtc_api",
    AGENT_REPLY = "agent_reply",
    CAMPAIGN_PREVIEW = "campaign_preview",
    EXTERNAL_OUTBOUND = "external_outbound",
    MONITOR = "monitor",
    FLOW = "flow",
    CALLBACK_CUSTOMER_FIRST_QUEUED = "callback_customer_first_queued",
    CALLBACK_CUSTOMER_FIRST_DIALED = "callback_customer_first_dialed",
  }

  enum MonitoringErrorTypes {
    INVALID_TARGET_STATE = "invalid_target_state",
  }

  interface AgentPermissions {
    OUTBOUND_CALL: "outboundCall";
    VOICE_ID: "voiceId";
  }

  /*
   * A callback to receive notifications of success or failure.
   */
  type SuccessFailCallback<T extends any[] = []> = (...args: T) => void;

  interface SuccessFailOptions {
    /** A callback that starts when the operation completes successfully. */
    readonly success?: SuccessFailCallback;

    /** A callback that starts when the operation has an error. */
    readonly failure?: SuccessFailCallback<[string]>;
  }

  interface CreateTaskCallbacks {
      /**
       * A callback that starts when the task is created successfully.
       * Receives the created task's contact ID.
       */
      readonly success?: SuccessFailCallback<[{ contactId: string }]>;

      /** A callback that starts when the operation has an error. */
      readonly failure?: SuccessFailCallback<[string]>;
  }

  interface AddParticipantOptions extends SuccessFailOptions {
    /**
     * Allows for additional parameters
    */
  }

  interface TransferOptions extends SuccessFailOptions {
    /**
     * Allows for additional parameters
    */
  }

  interface ConnectOptions extends SuccessFailOptions {
    /** The queue ARN to associate the contact with. */
    readonly queueARN?: string;

    /** The related contact ID for linking contacts. */
    readonly relatedContactId?: string;
  }

  interface AgentSetStateOptions {
    /**  Enables enqueuing agent state while agent is handling a live contact. */
    readonly enqueueNextState?: boolean;
  }

  /**
   * The Agent API provides event subscription methods and action methods which can be called on behalf of the agent.
   * There is only ever one agent per Streams instantiation and all contacts and actions are assumed to be taken on behalf of this one agent.
   */
  class Agent {

    /**
     * Subscribe a method to be called whenever new agent data is available.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onRefresh(callback: AgentCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent's state changes.
     *
     * @param callback A callback to receive the `AgentStateChange` API object instance.
     */
    onStateChange(callback: AgentStateChangeCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent becomes routable, meaning that they can be routed incoming contacts.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onRoutable(callback: AgentCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent becomes not-routable, meaning that they are online but cannot be routed incoming contacts.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onNotRoutable(callback: AgentCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent goes offline.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onOffline(callback: AgentCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent is put into an error state.
     * This can occur if Streams is unable to get new agent data, or if the agent fails to accept an incoming contact, or in other error cases.
     * It means that the agent is not routable, and may require that the agent switch to a routable state before being able to be routed contacts again.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onError(callback: AgentCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent is put into an error state specific to losing a WebSocket connection.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onWebSocketConnectionLost(callback: AgentCallback): void;

    /**
     * Subscribe a method to be called when the agent gains a WebSocket connection.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onWebSocketConnectionGained(callback: AgentCallback): void;

    /**
     * Subscribe a method to be called when the agent is put into an error state specific to softphone funcionality.
     *
     * @param callback A callback to receive the `SoftphoneError` error.
     */
    onSoftphoneError(callback: SoftphoneErrorCallback): Subscription;

    /**
     * Subscribe a method to be called whenever the agent's connection health state transitions.
     *
     * The callback fires on every state change and receives a `NetworkConnectionStatusChanged` payload
     * containing the new status and the transition timestamp. Use this single subscription in place
     * of piecing together lifecycle signals from lower-level APIs.
     *
     * @param callback A callback to receive the `NetworkConnectionStatusChanged` payload.
     */
    onNetworkConnectionStatusChanged(callback: NetworkConnectionStatusChangedCallback): Subscription;

    /**
     * Returns the current connection health status.
     *
     * Use this to retrieve the latest known status when subscribing late
     * (after the initial status event may have already been published).
     *
     * @returns The current connection status and timestamp.
     */
    getNetworkConnectionStatus(): Promise<NetworkConnectionStatusChanged>;

    /**
     * Subscribe a method to be called when the agent enters the "After Call Work" (ACW) state.
     * This is a non-routable state which exists to allow agents some time to wrap up after handling a contact before they are routed additional contacts.
     *
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onAfterCallWork(callback: AgentCallback): Subscription;

    /** 
     * Subscribe a method to be called when the agent is put into an error state specific to losing a WebSocket connection.
     * 
     * @param callback A callback to receive the `Agent` API object instance.
     */
    onWebSocketConnectionLost(callback: AgentCallback): void;

    /** Get the agent's current 'AgentAvailabilityState' object indicating their actual state type. */
    getAvailabilityState(): AgentAvailabilityState;

    /**
     * @deprecated Use getAvailabilityState() 
     * Get the agent's current `AgentState` object indicating their availability state type. 
     * */
    getState(): AgentState;

    /**
     * @deprecated Use getAvailabilityState()
     * Alias for `getState()`.
     * */
    getStatus(): AgentState;

    /**
     * Get the AgentState object of the agent's enqueued next status.
     * If the agent has not enqueued a next status, returns null.
     */
    getNextState(): AgentState;


    /**
     * Get the duration of the agent's state in milliseconds relative to local time.
     * This takes into account time skew between the JS client and the Amazon Connect service.
     */
    getStateDuration(): number;

    /**
     * Mostly for internal purposes only.
     * Contains strings which indicates actions that the agent can take in the CCP.
     */
    getPermissions(): string[];

    /**
     * Gets a list of `Contact` API objects for each of the agent's current contacts.
     *
     * @param contactTypeFilter If provided, only contacts of the given `ContactType` enum are returned.
     */
    getContacts(contactTypeFilter?: ContactType): Contact[];

    /** Gets the full `AgentConfiguration` object for the agent. */
    getConfiguration(): AgentConfiguration;

    /**
     * Gets the list of selectable `AgentState` API objects.
     * These are the agent states that can be selected when the agent is not handling a live contact.
     */
    getAgentStates(): AgentStateDefinition[];

    /** Gets the agent's routing profile. */
    getRoutingProfile(): AgentRoutingProfile;

    /** Gets the agent's voice enhancement mode */
    getVoiceEnhancementMode(): VoiceEnhancementMode;

    /**
     * Returns the agent's after contact work (ACW) configuration for all channels, or for one
     * channel.
     *
     * @param channel Optional channel name, in uppercase or lowercase. If omitted or null, the
     *   configurations of all channels are returned.
     */
    getACWConfigurations(channel?: ACWChannel | "voice" | "chat" | "task" | "email" | null): Promise<ACWConfigurations>;

    /**
     * Gets a map of channel type to 1 or 0.
     * 1 represents an enabled channel.
     * 0 represents a disabled channel.
     */
    getChannelConcurrency(): AgentChannelConcurrencyMap;

    /**
     * Gets a number indicating how many concurrent contacts can an agent have on a given channel.
     * 0 represents a disabled channel.
     *
     * @param channel The channel to get the configured concurrency.
     */
    getChannelConcurrency(channel: ChannelType): number;

    /** Gets the agent's ARN. */
    getAgentARN(): string;

    /** Gets the agent's user friendly display name. */
    getName(): string;

    /**
     * Gets the agent's phone number.
     * This is the phone number that is dialed by Amazon Connect to connect calls to the agent for incoming and outgoing calls if softphone is not enabled.
     */
    getExtension(): string;

    /** Returns a list of eligible countries to be dialed / deskphone redirected. */
    getDialableCountries(): string[];

    /** Indicates whether the agent's phone calls should route to the agent's browser-based softphone or the telephone number configured as the agent's extension. */
    isSoftphoneEnabled(): boolean;

    /**
     * Updates the agent's configuration with the given `AgentConfiguration` object.
     * The phone number specified must be in E.164 format or the update fails.
     *
     * @param config The desired configuration.
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    setConfiguration(
      config: AgentConfiguration,
      callbacks?: SuccessFailOptions
    ): void;

    /**
     * Set the agent's current availability state.
     * Will enqueue state if the agent is handling a live contact and enqueueNextState is true.
     *
     * @param state The new agent state.
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     * @param options
     */
    setState(
      state: AgentStateDefinition,
      callbacks?: SuccessFailOptions,
      options?: AgentSetStateOptions
    ): void;

    /**
     * Create task contact.
     * Can only be performed if the agent is not handling a live contact.
     *
     * @param taskContact The new task contact.
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    createTask(taskContact: TaskContactDefinition, callbacks?: CreateTaskCallbacks): void;

    /** Alias for `setState()`. */
    setStatus(
      state: AgentStateDefinition,
      callbacks?: SuccessFailOptions
    ): void;

    /**
     * Creates an outbound contact to the given endpoint.
     *
     * @param endpoint An `Endpoint` API object to connect to.
     * @param connectOptions The connection options.
     */
    connect(endpoint: Endpoint, connectOptions?: ConnectOptions): void;

    /** Returns a list of the ARNs associated with this agent's routing profile's queues. */
    getAllQueueARNs(): string[];

    /**
     * Returns the endpoints associated with the queueARNs specified in `queueARNs`.
     *
     * @param queueARNs A single Queue ARN or a list of Queue ARNs associated with the desired queues.
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    getEndpoints(
      queueARNs: string | string[],
      callbacks: GetEndpointsCallbacks
    ): void;

    /**
     * The data behind the `Agent` API object is ephemeral and changes whenever new data is provided.
     * This method provides an opportunity to create a snapshot version of the `Agent` API object and save it for future use, such as adding to a log file or posting elsewhere.
     */
    toSnapshot(): Agent;

    /** Sets the agent local media to mute mode. */
    mute(): void;

    /** Sets the agent localmedia to unmute mode. */
    unmute(): void;

    /**
     * Sets the speaker device (output device for call audio)
     *
     * @param deviceId The id of the media device.
     */
    setSpeakerDevice(deviceId: string): void;

    /**
     * Sets the microphone device (input device for call audio)
     *
     * @param deviceId The id of the media device.
     */
    setMicrophoneDevice(deviceId: string): void;

    /**
     * Sets the ringer device (output device for ringtone)
     *
     * @param deviceId The id of the media device.
     */
    setRingerDevice(deviceId: string): void;

    /**
     * The `agent.setCameraDevice()` API is used to broadcast a change in the camera device (input device for camera) state. However, it does not actually switch the camera device. 
     * Instead, it triggers the `agent.onCameraDeviceChanged()` callback to notify listeners of the updated camera device state.
     * To handle the camera functionality, you would need to use either the [Amazon Chime SDK JS](https://github.com/aws/amazon-chime-sdk-js) or the [Amazon Chime SDK Component Library React](https://github.com/aws/amazon-chime-sdk-component-library-react).
     * 
     * Specifically, you can use the following APIs:
     * - [Amazon Chime SDK JS - audioVideo.startVideoInput](https://aws.github.io/amazon-chime-sdk-js/classes/defaultaudiovideofacade.html#startvideoinput)
     * - [Amazon Chime SDK Component Library React - useVideoInputs](https://aws.github.io/amazon-chime-sdk-component-library-react/?path=/docs/sdk-hooks-usevideoinputs--page)
     * 
     * After you have selected a new device using the Chime SDK, you can use `agent.setCameraDevice(deviceId)` to notify the state update, and then use the `agent.onCameraDeviceChanged()` callback to handle the state update.
     * 
     * @param deviceId The id of the media device.
     */
    setCameraDevice(deviceId: string): void;

    /**
      * The `agent.setBackgroundBlur()` API is used to broadcast a change in the Background Blur state. However, it does not actually enable or disable the blur effect.
      * Instead, it triggers the `agent.onBackgroundBlurChanged()` callback to notify listeners of the updated blur state.
      * 
      * To handle the Background Blur functionality, you would need to use either the [Amazon Chime SDK JS](https://github.com/aws/amazon-chime-sdk-js) or the [Amazon Chime SDK Component Library React](https://github.com/aws/amazon-chime-sdk-component-library-react).
      * 
      * Specifically, you can use the following resources:
      * - [Amazon Chime SDK JS - Adding background filters to your application](https://aws.github.io/amazon-chime-sdk-js/modules/backgroundfilter_videofx_processor.html#adding-background-filters-to-your-application)
      * - [Amazon Chime SDK Component Library React - BackgroundBlurProvider](https://aws.github.io/amazon-chime-sdk-component-library-react/?path=/docs/sdk-providers-backgroundblurprovider--page)
      * 
      * After you have changed the actual Background Blur state using the Chime SDK, you can use `agent.setBackgroundBlur(isBackgroundBlurEnabled)` to notify the state update, and then use the `agent.onBackgroundBlurChanged()` callback to handle the state update.
     *
     * @param isBackgroundBlurEnabled Indicates whether Background Blur is enabled
     */
    setBackgroundBlur(isBackgroundBlurEnabled: boolean): void;

    /**
     * Sets the voice enhancement mode for the agent.
     *
     * @param mode The desired voice enhancement mode.
     */
    setVoiceEnhancementMode(mode: VoiceEnhancementMode): Promise<void>;

    /**
     * Subscribe a method to be called when the agent updates the mute status, meaning that agents mute/unmute APIs are called and the local media stream is successfully updated with the new status.
     *
     * @param callback A callback to receive updates on agent mute state
     */
    onMuteToggle(callback: AgentMutedStatusCallback): Subscription;

    /**
     * Creates an outbound contact to the given endpoint.
     *
     * @param endpoint An `Endpoint` API object to connect to.
     * @param connectOptions The connection options.
     */
    connect(endpoint: Endpoint, connectOptions?: ConnectOptions): void;

    /**
     * Subscribe a method to be called when the agent's microphone media stream is attached to the WebRTC connection for a softphone call, which happens between connect.ContactEvents.CONNECTING and connect.ContactEvents.CONNECTED events. 
     * This API is useful to do operations that require the local media stream such as setMicrophoneDevice and mute/unmute before CONNECTED event.
     * 
     * @param callback
     */
    onLocalMediaStreamCreated(callback: UserMediaDeviceChangeCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent changes the speaker device (output device for call audio).
     *
     * @param callback A callback to receive updates on the speaker device
     */
    onSpeakerDeviceChanged(callback: UserMediaDeviceChangeCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent changes the microphone device (input device for call audio).
     *
     * @param callback A callback to receive updates on the microphone device
     */
    onMicrophoneDeviceChanged(callback: UserMediaDeviceChangeCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent changes the ringer device (output device for ringtone).
     *
     * @param callback A callback to receive updates on the ringer device
     */
    onRingerDeviceChanged(callback: UserMediaDeviceChangeCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent changes the camera device (input device for camera).
     *
     * @param callback A callback to receive updates on the camera device
     */
    onCameraDeviceChanged(callback: UserMediaDeviceChangeCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent changes the Background Blur state for camera device (input device for camera).
     *
     * @param callback A callback to receive updates on the Background Blur state
     */
    onBackgroundBlurChanged(callback: UserBackgroundBlurChangeCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent has a nextState.
     *
     * @param callback A callback that is invoked with the Agent object.
     */
    onEnqueuedNextState(callback: AgentCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent's enqueued nextState is
     * cleared (the previously enqueued next state is no longer pending).
     *
     * @param callback A callback that is invoked with the Agent object.
     */
    onClearedNextState(callback: AgentCallback): Subscription;
  }

  interface AgentMutedStatus {
    /** A value indicating whether the agent local media is muted. */
    readonly muted: boolean;
  }

  interface AgentStateChange {
    /** The `Agent` API object. */
    readonly agent: Agent;

    /** The name of the agent's previous state. */
    readonly oldState: string;

    /** The name of the agent's new state. */
    readonly newState: string;
  }

  interface AgentStateDefinition {
    /** The agent state ARN. */
    readonly agentStateARN: string;

    /** The agent state type. */
    readonly type: AgentStateType;

    /** The name of the agent state to be displayed in the UI. */
    readonly name: string;
  }

  interface AgentPreferences {
    readonly locale?: string;
  }

  interface UserMediaDeviceChange {
    /** A value indicating the id of the media device. */
    readonly deviceId: string;
  }

  interface UserBackgroundBlurChange {
    /** A value indicating whether Background Blur is enabled. */
    readonly isBackgroundBlurEnabled: boolean;
  }

  interface VoiceEnhancementModeChange {
    readonly voiceEnhancementMode: VoiceEnhancementMode;
  }

  interface TaskContactDefinition {
    /** The  endpoint to assign to */
    readonly endpoint: Endpoint;

    /** The linked contact id */
    readonly previousContactId?: string;

    /** The task name */
    readonly name: string;

    /** The task description */
    readonly description?: string;

    /** The task references */
    readonly references?: ReferenceDictionary;

    /** The task scheduled time */
    readonly scheduledTime?: number;

    /** A random value */
    readonly idempotencyToken?: string;

  }

  /**
   * An object containing the current Agent availability state
   */
  interface AgentAvailabilityState {
    /** The name of the agent's actual availability state. */
    readonly state: string;
    /** Date indicating when the agent went into the current state. */
    readonly timeStamp: Date;
    /** The agent availability state type, as per the `AgentStateType` enumeration. */
    readonly type: AgentStateType;
    /** The agent state ARN. */
    readonly agentStateARN?: string;
    /** Indicates when the state was set (start timestamp). */
    readonly startTimestamp?: Date;
  }

  /** An object containing the current Agent state. */
  interface AgentState {
    /** The agent's current state ARN. */
    readonly agentStateARN: string | null;

    /** The name of the agent's current availability state. */
    readonly name: string;

    /** Indicates when the state was set. */
    readonly startTimestamp: Date;

    /** The agent's current availability state type, as per the `AgentStateType` enumeration. */
    readonly type: AgentStateType;
  }

  interface AgentConfiguration {
    /** See `agent.getAgentStates()` for more info. */
    readonly agentStates: AgentStateDefinition[];

    readonly agentPreferences?: AgentPreferences;

    /** The voice enhancement mode the agent has set */
    readonly voiceEnhancementMode?: VoiceEnhancementMode;

    /** See `agent.getDialableCountries()` for more info. */
    readonly dialableCountries: string[];

    /** See `agent.getExtension()` for more info. */
    extension: string;

    /** See `agent.getName()` for more info. */
    readonly name: string;

    /** See `agent.getPermissions()` for more info. */
    readonly permissions: string[];

    /** See `agent.getRoutingProfile()` for more info. */
    readonly routingProfile: AgentRoutingProfile;

    /** @deprecated Use contact.isAutoAcceptEnabled() instead. */
    readonly softphoneAutoAccept: boolean;

    /** See `agent.isSoftphoneEnabled()` for more info. */
    softphoneEnabled: boolean;

    /** The username for the agent as entered in their Amazon Connect user account. */
    readonly username: string;

    /** The ARN of the agent */
    readonly agentARN: string;
  }

  type VoiceEnhancementMode = "VOICE_ISOLATION" | "NOISE_SUPPRESSION" | "NONE";

  interface AgentRoutingProfile {
    /** See `agent.getChannelConcurrency()` for more info. */
    readonly channelConcurrencyMap: AgentChannelConcurrencyMap;

    /** The default queue which should be associated with outbound contacts. */
    readonly defaultOutboundQueue: Queue;

    /** The name of the routing profile. */
    readonly name: string;

    /** The queues contained in the routing profile. */
    readonly queues: Queue[];

    /** The routing profile ARN. */
    readonly routingProfileARN: string;

    /** Alias for `routingProfileARN`. */
    readonly routingProfileId: string;
  }

  type AgentChannelConcurrencyMap = {
    readonly [channel in ChannelType]: number;
  };

  interface GetEndpointsResult {
    endpoints: Endpoint[];
    addresses: Endpoint[];
  }

  interface GetEndpointsCallbacks {
    readonly success: SuccessFailCallback<[GetEndpointsResult]>;
    readonly failure?: SuccessFailCallback<[string]>;
  }

  interface AttributeDictionary {
    readonly [key: string]: {
      name: string;
      value: string;
    } | undefined;
  }

  interface SegmentAttributeDictionary {
    readonly [key: string]: {
      valueString: string;
    } | undefined;
  }

  interface ReferenceDictionary {
    readonly [key: string]: {
      type: ReferenceType;
      value: string;
    } | undefined;
  }

  interface ChannelContext {
    scheduledTime?: number,
    taskTemplateId?: string
    taskTemplateVersion?: number
  }

  /**
   * The Contact API provides event subscription methods and action methods which can be called on behalf of a specific contact.
   * Contacts come and go and so should these API objects.
   * It is good practice not to persist these objects or keep them as internal state.
   * If you need to, store the `contactId` of the contact and make sure that the contact still exists by fetching it from the `Agent` API object before calling methods on it.
   */
  class Contact {
    /** The unique contactId of this contact. */
    readonly contactId: string;

    /**
     * Subscribe a method to be invoked whenever the contact is updated.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onRefresh(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when a queue callback contact is incoming.
     * In this state, the contact is waiting to be accepted if it is a softphone call or is waiting for the agent to answer if it is not a softphone call.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onIncoming(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when the contact is pending.
     * This event is expected to occur before the connecting event.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onPending(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when the contact is connecting.
     * This works with chat and softphone contacts.
     * This event happens when a call or chat comes in, before accepting (there is an exception for queue callbacks, in which onConnecting's handler is started after the callback is accepted).
     * Note that once the contact has been accepted, the `onAccepted` handler will be triggered.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onConnecting(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked whenever the contact is accepted.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onAccepted(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked whenever the contact is missed.
     * This is an event which is fired when a contact is put in state "missed" by the backend, which happens when the agent does not answer for a certain amount of time, when the agent rejects the call, or when the other participant hangs up before the agent can accept.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onMissed(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked whenever the contact is ended or destroyed.
     * This could be due to the conversation being ended by the agent, or due to the contact being missed.
     * Call `contact.getState()` to determine the state of the contact and take appropriate action.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onEnded(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked whenever the contact is destroyed.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onDestroy(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked whenever the contact enters the ACW state, named `ContactStateType.ENDED`.
     * This is after the connection has been closed, but before the contact is destroyed.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onACW(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when the contact is connected.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onConnected(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when the contact error event is triggered.
     * This event is only triggered when a contact state of type error appears in the snapshot.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onError(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when screen sharing session is started for the contact.
     * This event is triggered when the screen sharing session is successfully initiated for WebRTC contacts.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onScreenSharingStarted(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when screen sharing session is stopped for the contact.
     * This event is triggered when the screen sharing session is terminated for WebRTC contacts.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onScreenSharingStopped(callback: ContactCallback): Subscription;

    /**
     * Subscribe a method to be invoked when screen sharing session initiation fails for the contact.
     * This event is triggered when `contact.startScreenSharing` call fails.
     *
     * @param callback A callback to receive the `Contact` API object instance.
     */
    onScreenSharingError(callback: ContactCallback): Subscription;

    /**
     * Initiates the screen sharing session for the contact.
     *
     * The method first verifies that the contact is a web calling contact (contact subtype must be `connect:WebRTC`) and that the contact is in a connected state (`this.isConnected()` is `true`). If either condition is not met, an error is thrown.
     *
     * Once these conditions are satisfied, the `StartScreenSharing` API in Amazon Connect Service is called to initiate the screen sharing session.
     *
     * @param skipSessionInitiation If `true`, the screen sharing session initiation process is skipped, and the screen sharing started event is sent immediately. Defaults to `false`.
     * @throws An error if the contact type is not supported for screen sharing (only WebRTC contacts are supported).
     * @throws A `StateError` if the contact is not in a connected state.
     * @returns A promise that resolves when the screen sharing session is successfully started, or rejects with an error if the initiation fails.
     */
    startScreenSharing(skipSessionInitiation?: boolean): Promise<void>;

    /**
     * Stops the ongoing screen sharing session for the contact.
     *
     * The method first verifies that the contact is a web calling contact (contact subtype must be `connect:WebRTC`) and that the contact is in a connected state (`this.isConnected()` is `true`). If either condition is not met, an error is thrown.
     *
     * Once these conditions are satisfied, it fires `contact.onScreenSharingStopped` event.
     *
     * @throws An error if the contact type does not support screen sharing (only WebRTC contacts are supported).
     * @throws A `StateError` if the contact is not in a connected state.
     */
    stopScreenSharing(): Promise<void>;

    /**
     * Returns a formatted string with the contact event and ID.
     *
     * @param event The event to format.
     */
    getEventName(event: ContactEvents): string;

    /** Get the unique contactId of this contact. */
    getContactId(): string;

    /**
     * Get the original (initial) contact id from which this contact was transferred, or none if this is not an internal Connect transfer.
     * This is typically a contact owned by another agent, thus this agent will not be able to manipulate it.
     * It is for reference and association purposes only, and can be used to share data between transferred contacts externally if it is linked by originalContactId.
     */
    getOriginalContactId(): string;

    /** Alias for `getOriginalContactId()`. */
    getInitialContactId(): string;

    /**
     * Get the type of the contact.
     * This indicates what type of media is carried over the connections of the contact.
     */
    getType(): ContactType;

    /** Get an object representing the state of the contact. */
    getState(): ContactState;

    /** Alias for `getStatus()` */
    getStatus(): ContactState;

    /** Get name for the contact. */
    getName(): string;

    /** Get description for the contact. */
    getDescription(): string;

    /** Get references for the contact. */
    getReferences(): ReferenceDictionary;

    /** Get the duration of the contact in milliseconds. */
    getContactDuration(): number;

    /** Get the initiation method for the contact. */
    getInitiationMethod(): ContactInitiationMethod;

    /** Get the contact metadata. */
    getContactMetadata(): any;

    /** Get the related contact ID. */
    getRelatedContactId(): string | null;

    /** Get the contact association ID. */
    getContactAssociationId(): string | null;

    /** Get the customer endpoint. */
    getCustomerEndpoint(): Endpoint | null;

    /** Get the Connect system endpoint. */
    getConnectSystemEndpoint(): Endpoint | null;

    /**
     * Get the duration of the contact state in milliseconds relative to local time.
     * This takes into account time skew between the JS client and the Amazon Connect backend servers.
     */
    getStateDuration(): number;

    /** Alias for `getStateDuration()` */
    getStatusDuration(): number;

    /** Get the queue associated with the contact. */
    getQueue(): Queue;

    /** Gets the timestamp associated with when the contact was placed in the queue. */
    getQueueTimestamp(): Date;

    /** Get a list containing `Connection` API objects for each connection in the contact. */
    getConnections(): BaseConnection[];

    /** Get the initial connection of the contact. */
    getInitialConnection(): BaseConnection;

    /** Get the initial connection of the contact, or null if the initial connection is no longer active. */
    getActiveInitialConnection(): BaseConnection | null;

    /** Get a list of all of the third-party connections, i.e. the list of all connections except for the initial connection, or an empty list if there are no third-party connections. */
    getThirdPartyConnections(): BaseConnection[];

    /**
     * In Voice contacts, there can only be one active third-party connection.
     * This method returns the single active third-party connection, or null if there are no currently active third-party connections.
     */
    getSingleActiveThirdPartyConnection(): BaseConnection | null;

    /**
     * Gets the agent connection.
     * This is the connection that represents the agent's participation in the contact.
     */
    getAgentConnection(): BaseConnection;

    /** Gets a list of all active connections, i.e. connections that have not been disconnected. */
    getActiveConnections(): BaseConnection[];

    /**
     * Determines if there are exactly two active participants on a contact.
     * When using enhanced monitoring & barge, if there are only two active participants on a contact,
     * and one of them is the manager who has barged in, the manager cannot switch back to monitoring mode.
     */
    hasTwoActiveParticipants(): boolean;

    /** Gets a map of the attributes associated with the contact. */
    getAttributes(): AttributeDictionary;

    /** Gets the channel context for the contact. Currently, it's primarily used for task contacts*/
    getChannelContext(): ChannelContext | undefined;

    /** Gets a map of segment attributes associated with the contact */
    getSegmentAttributes(): SegmentAttributeDictionary;

    /** Gets the contact subtype, if present inside the segmentAttributes, associated with the contact */
    getContactSubtype(): string | null;

    /** Determine whether this contact is a softphone call. */
    isSoftphoneCall(): boolean;

    /** Determine whether this contact has video capabilities. */
    hasVideoRTCCapabilities(): boolean;

    /** Determine whether this contact has screen share capability. */
    hasScreenShareCapability(): boolean;

    /** Determine whether the agent in this contact can send video. */
    canAgentSendVideo(): boolean;

    /** Determine whether the agent in this contact can receive video. */
    canAgentReceiveVideo(): boolean;

    /** Determine whether the agent in this contact can send screen share. */
    canAgentSendScreenShare(): boolean;

    /** Determine whether the customer in this contact can send screen share. */
    canCustomerSendScreenShare(): boolean;

    /** Determine whether this is an inbound or outbound contact. */
    isInbound(): boolean;

    /**
     * Determine whether the contact is in a connected state.
     * Note that contacts no longer exist once they have been removed.
     * To detect these instances, subscribe to the `contact.onEnded()` event for the contact.
     */
    isConnected(): boolean;

    /**
     * Accept an incoming contact.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    accept(callbacks?: SuccessFailOptions): void;

    /**
     * Pause an active contact.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    pause(callbacks?: SuccessFailOptions): void;

    /**
     * Resume a paused contact.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    resume(callbacks?: SuccessFailOptions): void;

    /**
     * Close the contact and all of its associated connections.
     * This method can also reject and clear contacts but those behaviors will be deprecated.
     * If the contact is a voice contact, and there is a third-party, the customer remains bridged with the third party and will not be disconnected from the call.
     * Otherwise, the agent and customer are disconnected.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    destroy(callbacks?: SuccessFailOptions): void;

    /**
     * Reject an incoming contact.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    reject(callbacks?: SuccessFailOptions): void;

    /**
     * Clear the contact.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    clear(callbacks: SuccessFailOptions): void;

    /**
     * Enables after contact work (ACW) for this contact while the agent is connected to it, so the
     * contact enters ACW when it ends. Only valid while the contact is in the Connected state and
     * the agent's ACW mode for the contact's channel is ON_DEMAND. If ACW is already enabled, the
     * request succeeds and changes nothing.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    enableACW(callbacks?: ACWRequestCallbacks): void;

    /**
     * Disables after contact work (ACW) for this contact, so the contact does not enter ACW when it
     * ends, whether this application, another application or the agent enabled it. Only valid
     * while the contact is in the Connected state and the agent's ACW mode for the contact's
     * channel is ON_DEMAND. If ACW was never enabled for the contact, the request succeeds and
     * changes nothing.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    disableACW(callbacks?: ACWRequestCallbacks): void;

    /** Checks whether after contact work (ACW) is enabled for this contact. */
    isACWEnabled(): Promise<ACWEnabledStatus>;

    /**
     * This is an API that completes this contact entirely.
     * That means that this should only be used for non-monitoring agent connections.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    complete(callbacks?: SuccessFailOptions): void;

    /**
     * Provide diagnostic information for the contact in the case something exceptional happens on the front end.
     * The Streams logs will be published along with the issue code and description provided here.
     *
     * @param issueCode An arbitrary issue code to associate with the diagnostic report.
     * @param description A description to associate with the diagnostic report.
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    notifyIssue(issueCode: string, description: string, callbacks?: SuccessFailOptions): void;

    /**
     * Add a new outbound third-party connection to this contact and connect it to the specified endpoint.
     *
     * @param endpoint The endpoint to add.
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    addConnection(endpoint: Endpoint, callbacks?: SuccessFailOptions): void;

    /**
     * Adds a new participant to the contact
     * For Voice contacts, this will place all existing participants on hold
     *    and then add the new participant
     * For Chat contacts, this will invite the new participant directly to the chat
     */
    addParticipant(endpoint: Endpoint, options?: AddParticipantOptions): void;

    /**
     * Transfer the contact to the new participant and drop the existing participant(s)
     * This is only supported in Chat and Task
     */
    transfer(endpoint: Endpoint, options?: TransferOptions): void;

    /**
     * Rotate through the connected and on hold connections of the contact.
     * This operation is only valid if there is at least one third-party connection and the initial connection is still connected.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    toggleActiveConnections(callbacks?: SuccessFailOptions): void;

    /**
     * Conference together the active connections of the conversation.
     * This operation is only valid if there is at least one third-party connection and the initial connection is still connected.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    conferenceConnections(callbacks?: SuccessFailOptions): void;

    /**
     * The data behind the `Contact` API object is ephemeral and changes whenever new data is provided.
     * This method provides an opportunity to create a snapshot version of the `Contact` API object and save it for future use, such as adding to a log file or posting elsewhere.
     */
    toSnapshot(): Contact;

    /** Determine whether this contact is a softphone call and multiparty conference feature is turned on.  */
    isMultiPartyConferenceEnabled(): boolean;

    /** Determines if the contact is under manager's supervision */
    isUnderSupervision(): boolean;

    /**
    * Updates the monitor participant state to switch between different monitoring modes.
    * 
    * @param targetState A MonitoringMode enum member
    * @param callbacks Success and failure callbacks to determine whether the operation was successful
    */
    updateMonitorParticipantState(targetState: MonitoringMode, callbacks?: SuccessFailOptions): void;

    /**
     * Updates the monitor participant state to silent monitor mode.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful
     */
    silentMonitor(callbacks?: SuccessFailOptions): void;

    /**
     * Updates the monitor participant state to barge mode.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful
     */
    bargeIn(callbacks?: SuccessFailOptions): void;

    /**
     * Checks if auto accept is enabled for the contact.
     * If true, then the agent would not need to manually accept the contact.
     *
     * @returns { boolean } Returns true if enabled; false otherwise.
     */
    isAutoAcceptEnabled(): boolean;

    /** Returns a Promise that resolves to the contact's instance details. */
    getInstanceDetails(): Promise<InstanceDetails>;
  }

  interface InstanceDetails {
    origin: string;
    region: string;
  }

  class QuickResponses {
    /** 
     * Determine whether Quick Responses is enabled for this instance. Should only be called once during initialization
     * @returns A boolean, true if feature is enabled, false otherwise.
     */
    static isEnabled(): Promise<boolean>;

    /**
     * Sends a request to retrieve a list of quick responses.
     * @param params  Uses QuickResponsesQuery interface
     * @returns An array of objects with QuickResponse interface
     */
    static searchQuickResponses(params: QuickResponsesQuery): Promise<SearchQuickResponsesResult>;
  }

  interface QuickResponsesQuery {
    query: string;
    contactId?: string;
    nextToken?: string;
    debounceMS?: number;
  }

  interface SearchQuickResponsesResult {
    results: QuickResponse[],
    nextToken?: string
  }
  interface QuickResponse {
    quickResponseArn: string;
    quickResponseId: string;
    knowledgeBaseArn: string;
    knowledgeBaseId: string;
    name: string;
    version: string;
    contentType: QuickResponseContentType;
    status: QuickResponseStatusType;
    statusReason: string;
    createdTime: number;
    lastModifiedTime: number;
    title?: string;
    contents: QuickResponseContentsType;
    description?: string;
    groupingConfiguration: GroupingConfigurationType;
    shortcutKey?: string;
    lastModifiedBy: string;
    isActive: boolean;
    channels: QuickResponseChannels;
    language: string;
    tags: Tags;
  }

  type QuickResponseContentType = 'markdown' | 'plainText';
  type QuickResponseStatusType = 'active' | 'inactive';
  type QuickResponseContentsType = {
    plainText: {
      content: string;
    };
    markdown: {
      content: string;
    };
  };
  type GroupingConfigurationType = {
    criteria: string;
    values: Array<string | null>;
  };
  type QuickResponseChannelType = 'Chat' | 'email' | 'voice' | 'tasks';
  type QuickResponseChannels = Array<QuickResponseChannelType>;
  type Tags = Array<string | null>;

  type CustomerAuthenticationStatus = 'AUTHENTICATED' | 'FAILED' | 'TIMEOUT';
  type CustomerAuthenticationMethod = 'CONNECT' | 'CUSTOM';
  type CustomerAuthenticationDetails = {
    /** The identity provider that issued the authentication */
    IdentityProvider?: string;
    /** The user pool app client that authenticated your user. */
    ClientId?: string;
    /** Enum which represents whether the customer is authenticated or not */
    Status: CustomerAuthenticationStatus;
    /** Metadata for the customer profile associated with the contact */
    AssociatedCustomerId?: string;
    /** Connect managed auth vs customer managed auth. */
    AuthenticationMethod?: CustomerAuthenticationMethod;
  };

  interface ContactState {
    /** The contact state type, as per the ContactStateType enumeration. */
    readonly type: ContactStateType;

    /** Indicates when the the contact was put in that state. */
    readonly timestamp: Date;
  }

  interface Queue {
    /** The name of the queue. */
    readonly name: string;

    /** The ARN of the queue. */
    readonly queueARN: string;

    /** Alias for `queueARN`. */
    readonly queueId: string;
  }

  class Endpoint {
    readonly endpointARN: string;
    readonly endpointId: string;
    readonly type: EndpointType;
    readonly name: string;
    readonly phoneNumber: string;
    readonly agentLogin: string;
    readonly queue: string;

    /**
     * Creates an endpoint from a E.164 phone number.
     *
     * @param phoneNumber The E.164 endpoint phone number.
     */
    static byPhoneNumber(phoneNumber: string): Endpoint;
  }

  class SoftphoneError {
    readonly errorType: string;
    readonly errorMessage: string;
    readonly endPointUrl: string;

    constructor(errorType: string, errorMessage: string, endPointUrl: string);

    getErrorType(): string;

    getErrorMessage(): string;

    getEndPointUrl(): string;
  }

  /**
   * The Connection API provides action methods (no event subscriptions) which can be called to manipulate the state of a particular connection within a contact.
   * Like contacts, connections come and go.
   * It is good practice not to persist these objects or keep them as internal state.
   * If you need to, store the contactId and connectionId of the connection and make sure that the contact and connection still exist by fetching them in order from the Agent API object before calling methods on them.
   */
  class BaseConnection {
    /** The unique contactId of the contact to which this connection belongs. */
    readonly contactId: string;

    /** The unique connectionId for this connection. */
    readonly connectionId: string;

    /** Gets the unique contactId of the contact to which this connection belongs. */
    getContactId(): string;

    /** Gets the unique connectionId for this connection. */
    getConnectionId(): string;

    /** Gets the endpoint to which this connection is connected. */
    getEndpoint(): Endpoint;

    /** Alias for `getEndpoint()`. */
    getAddress(): Endpoint;

    /** Gets the `ConnectionState` object for this connection. */
    getState(): ConnectionState;

    /** Alias for `getState()` */
    getStatus(): ConnectionState;

    /**
     * Get the duration of the connection state, in milliseconds, relative to local time.
     * This takes into account time skew between the JS client and the Amazon Connect service.
     */
    getStateDuration(): number;

    /** Alias for `getStateDuration()` */
    getStatusDuration(): number;

    /** Get the type of connection. */
    getType(): ConnectionType;

    /** Get the currently monitored contact info, or null if that does not exist. */
    getMonitorInfo(): MonitorInfo | null;

    /** Determine if the connection is the contact's initial connection. */
    isInitialConnection(): boolean;

    /**
     * Determine if the contact is active.
     * The connection is active it is incoming, connecting, connected, or on hold.
     */
    isActive(): boolean;

    /** Determine if the connection is connected, meaning that the agent is live in a conversation through this connection. */
    isConnected(): boolean;

    /** Determine whether the connection is in the process of connecting. */
    isConnecting(): boolean;

    /** Determine whether the connection is on hold. */
    isOnHold(): boolean;

    /**
     * Ends the connection.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    destroy(callbacks?: SuccessFailOptions): void;

    /**
     * Send a digit or string of digits through this connection.
     * This is only valid for contact types that can accept digits, currently this is limited to softphone-enabled voice contacts.
     *
     * @param digits The digits to dial.
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    sendDigits(digits: string, callbacks?: SuccessFailOptions): void;

    /**
     * Put this connection on hold.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    hold(callbacks?: SuccessFailOptions): void;

    /**
     * Resume this connection if it was on hold.
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    resume(callbacks?: SuccessFailOptions): void;
  }

  /**
   * The VoiceConnection API provides action methods (no event subscriptions) which can be called to manipulate the state of a particular voice connection within a contact.
   * Like contacts, connections come and go.
   * It is good practice not to persist these objects or keep them as internal state.
   * If you need to, store the `contactId` and `connectionId` of the connection and make sure that the contact and connection still exist by fetching them in order from the `Agent` API object before calling methods on them.
   */
  class VoiceConnection extends BaseConnection {
    /** Returns the media info object associated with this connection. */
    getMediaInfo(): VoiceMediaInfo;

    /** Returns the `MediaType` enum value: `"softphone"`. */
    getMediaType(): MediaType.SOFTPHONE;

    /** Gets a `Promise` with the media controller associated with this connection. */
    getMediaController(): Promise<any>;

    /** Returns the `SpeakerId` associated to this Voice Connection */
    getVoiceIdSpeakerId(): Promise<any>;

    /** Returns the `VoiceId speaker status` associated to this Voice Connection */
    getVoiceIdSpeakerStatus(): Promise<any>;

    /** Opt out speaker associated to this Voice Connection from VoiceId*/
    optOutVoiceIdSpeaker(): Promise<any>;

    /** Returns VoiceId speaker authentication status */
    evaluateSpeakerWithVoiceId(startNewSession?: boolean): Promise<any>;

    /** Enroll speaker into VoiceId */
    enrollSpeakerInVoiceId(callbackOnAudioCollectionComplete?: Function): Promise<any>;

    /** Update speaker id */
    updateVoiceIdSpeakerId(speakerId: string): Promise<any>;

    /** Delete speaker id */
    deleteVoiceIdSpeakerId(): Promise<any>;

    /** Returns the quick connect name of the third-party call participant with which the connection is associated. */
    getQuickConnectName(): string | null;

    /** Determine whether the connection is mute server side. */
    isMute(): boolean;

    /**
     * Mute the connection server side
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    muteParticipant(callbacks?: SuccessFailOptions): void;

    /**
     * Unmute the connection server side if it was mute
     *
     * @param callbacks Success and failure callbacks to determine whether the operation was successful.
     */
    unmuteParticipant(callbacks?: SuccessFailOptions): void;

    /** Determine whether the connection can send video. */
    canSendVideo(): boolean;

    /** Returns the video capabilities associated with the connection. */
    getCapabilities(): CapabilitiesDictionary;

    /** Provides a promise which resolves with the API response from createTransport transportType web_rtc for this connection. */
    getVideoConnectionInfo(): Promise<any>;

    /**
    * Returns true if monitorStatus is MonitoringMode.SILENT_MONITOR. This means the supervisor connection is in silent monitoring state. 
    * Regular agent will not see supervisor's connection in the snapshot while it is in silent monitor state.
    */
    isSilentMonitor(): boolean;

    /**
    * Returns true if monitorStatus is MonitoringMode.BARGE. 
    * This means the connection is in barge-in state. Regular agent will see the supervisor's connection in the list of connections in the snapshot.
    */
    isBarge(): boolean;

    /** Returns true if agent's monitoringCapabilities contain MonitoringMode.SILENT_MONITOR type. */
    isSilentMonitorEnabled(): boolean;

    /** Returns true if agent's monitoringCapabilities contain MonitoringMode.BARGE state type. */
    isBargeEnabled(): boolean;

    /** Returns the array of enabled monitor states of this connection or undefined, if connection doesn't have enabled monitor states. The array will consist of MonitoringMode enum values. */
    getMonitorCapabilities(): MonitoringMode[] | undefined;

    /**
     * Returns the current monitoring state of this connection.
     * This value can be one of MonitoringMode enum values if the agent is supervisor, otherwise the monitorStatus will be null for the agent.
     */
    getMonitorStatus(): MonitoringMode | null;

    /** Returns true if the connection was forced muted by the manager. */
    isForcedMute(): boolean;

    /** Subscribes a callback invoked when the participant is placed on hold. */
    onParticipantHold(callback: (event: any) => void): Subscription;

    /** Subscribes a callback invoked when the participant is resumed from hold. */
    onParticipantResume(callback: (event: any) => void): Subscription;

    /** Returns a Promise that resolves to whether the participant can be resumed. */
    canResumeParticipant(): Promise<boolean>;

    /** Subscribes a callback invoked when the canResumeParticipant status changes. */
    onCanResumeParticipantUpdated(callback: (event: any) => void): Subscription;

    /** Returns true if this connection has the screen share SEND capability. */
    canSendScreenShare(): boolean;
  }

  /**
   * The ChatConnection API provides action methods (no event subscriptions) which can be called to manipulate the state of a particular chat connection within a contact.
   * Like contacts, connections come and go.
   * It is good practice not to persist these objects or keep them as internal state.
   * If you need to, store the `contactId` and `connectionId` of the connection and make sure that the contact and connection still exist by fetching them in order from the `Agent` API object before calling methods on them.
   */
  class ChatConnection extends BaseConnection {
    /** Get the media info object associated with this connection. */
    getMediaInfo(): ChatMediaInfo;

    /** Provides a promise which resolves with the API response from createTransport transportType chat_token for this connection. */
    getConnectionToken(): Promise<ConnectionToken>;

    /** Returns the `MediaType` enum value: `"chat"`.  */
    getMediaType(): MediaType.CHAT;

    /**
     * Gets a `Promise` with the media controller associated with this connection.
     * The promise resolves to a `ChatSession` object from `amazon-connect-chatjs` library.
     */
    getMediaController(): Promise<any>;

    /**
     * Returns true if monitorStatus is MonitoringMode.SILENT_MONITOR. This means the supervisor connection is in silent monitoring state.
     * Regular agent will not see supervisor's connection in the snapshot while it is in silent monitor state.
     */
    isSilentMonitor(): boolean;

    /**
     * Returns true if monitorStatus is MonitoringMode.BARGE.
     * This means the connection is in barge-in state. Regular agent will see the supervisor's connection in the list of connections in the snapshot.
     */
    isBarge(): boolean;

    /** Returns true if agent's monitoringCapabilities contain MonitoringMode.SILENT_MONITOR type. */
    isSilentMonitorEnabled(): boolean;

    /** Returns true if agent's monitoringCapabilities contain MonitoringMode.BARGE state type. */
    isBargeEnabled(): boolean;

    /** Returns the array of enabled monitor states of this connection. The array will consist of MonitoringMode enum values. */
    getMonitorCapabilities(): MonitoringMode[];

    /**
     * Returns the current monitoring state of this connection.
     * This value can be one of MonitoringMode enum values if the agent is supervisor, otherwise the monitorStatus will be undefined for the agent.
     */
    getMonitorStatus(): MonitoringMode | null;

    /**
     * Returns the name associated with the connection
     */
    getParticipantName(): string | null;

    /** Get authentication details for customer in chat
     *  returns `null` if customer is not authenticated.
     *  returns `CustomerAuthenticationDetails` if customer is authenticated.
     */
    getAuthenticationDetails(): CustomerAuthenticationDetails | null;

    /** Determine if customer in chat is authenticated.
     *  return `true` if customer is authenticated
     *  return `false` if customer is not authenticated
     */
    isAuthenticated(): boolean;
  }

  /**
   * The TaskConnection API provides action methods (no event subscriptions) which can be called to manipulate the state of a particular task connection within a contact.
   * Like contacts, connections come and go.
   * It is good practice not to persist these objects or keep them as internal state.
   * If you need to, store the `contactId` and `connectionId` of the connection and make sure that the contact and connection still exist by fetching them in order from the `Agent` API object before calling methods on them.
   */
  class TaskConnection extends BaseConnection {
    /** Get the media info object associated with this connection. */
    getMediaInfo(): TaskMediaInfo;

    /** Returns the `MediaType` enum value: `"task"`.  */
    getMediaType(): MediaType.TASK;

    /**
     * Gets a `Promise` with the media controller associated with this connection.
     * The promise resolves to a `ChatSession` object from `amazon-connect-taskjs` library.
     */
    getMediaController(): Promise<any>;
  }

  class SessionExpirationWarningManager {  
    /**
     * Subscribe a method to be called when the agent's session is about to expire
     * due to inactivity
     * 
     * @param {OnExpirationWarningCallback} 
     */
    onExpirationWarning(callback: OnExpirationWarningCallback): Subscription;

    /**
     * Subscribe a method to be called when the agent's session expiration warning
     * is cleared
     * 
     * @param {OnExpirationWarningClearedCallback} 
     */
    onExpirationWarningCleared(callback: OnExpirationWarningClearedCallback): Subscription;

    /**
     * Subscribe a method to be called when attempting to extend
     * the agent's session fails
     * 
     * @param {OnExpirationWarningClearedCallback} 
     */
    onSessionExtensionError(callback: OnSessionExtensionErrorCallback): Subscription;
  }

  interface CapabilitiesDictionary {
    readonly [key: string]: string;
  }

  interface ConnectionState {
    /** A `Date` object that indicates when the the connection was put in that state. */
    readonly timestamp: Date;

    /** The connection state type, as per the `ConnectionStateType` enumeration. */
    readonly type: ConnectionStateType;
  }

  interface ConnectionToken {
    readonly chatTokenTransport: {
      readonly expiry: string;
      readonly participantToken: string;
    };
  }

  interface VoiceMediaInfo {
    readonly autoAccept: boolean;
    readonly callConfigJson: string;
    readonly callContextToken: string;
    readonly callType: SoftphoneCallType;
    readonly mediaLegContextToken: string;
  }

  interface ChatMediaInfo {
    readonly contactId: string;
    getConnectionToken: ChatConnection["getConnectionToken"];
    readonly initialContactId: string;
    readonly originalInfo: {
      readonly chatAutoAccept: boolean;
      readonly connectionData: string;
      readonly customerName: string | null;
      readonly agentName: string | null;
    };
    readonly participantId: string;
    readonly participantToken: string;
  }

  interface TaskMediaInfo {
    readonly contactId: string;
    readonly initialContactId: string;
  }

  interface MonitorInfo {
    readonly agentName: string;
    readonly customerName: string;
    readonly joinTime: Date;
  }

  enum LogLevel {
    TEST = "TEST",
    TRACE = "TRACE",
    DEBUG = "DEBUG",
    INFO = "INFO",
    LOG = "LOG",
    WARN = "WARN",
    ERROR = "ERROR",
    CRITICAL = "CRITICAL",
  }

  /**
   * The Streams library comes with a logging utility that can be used to easily gather logs and provide them for diagnostic purposes.
   * You can even add your own logs to this logger if you prefer.
   * Logs are written to the console log per normal and also kept in memory.
   */
  interface Logger {
    /**
     * Adds a log entry with debug level.
     * @param template The `printf`-style template.
     * @param args The arguments to the template.
     */
    debug(template: string, ...args: unknown[]): LogEntry;

    /**
     * Adds a log entry with info level.
     * @param template The `printf`-style template.
     * @param args The arguments to the template.
     */
    info(template: string, ...args: unknown[]): LogEntry;

    /**
     * Adds a log entry with warn level.
     * @param template The `printf`-style template.
     * @param args The arguments to the template.
     */
    warn(template: string, ...args: unknown[]): LogEntry;

    /**
     * Adds a log entry with error level.
     * @param template The `printf`-style template.
     * @param args The arguments to the template.
     */
    error(template: string, ...args: unknown[]): LogEntry;

    /** Downloads the logs on the agent's machine in JSON form. */
    download(): void;

    /**
     * Set the log level.  This is the minimum level at which logs will
     * be kept for later archiving.
     * @param level The log level.
     */
    setLogLevel(level: LogLevel): void;

    /**
     * Set the echo level.  This is the minimum level at which logs will
     * be printed to the javascript console.
     * @param level The log level.
     */
    setEchoLevel(level: LogLevel): void;
  }

  /** Allows to add additional information to a log entry. */
  interface LogEntry {
    /**
     * Adds an error stack trace and additional info.
     *
     * @param err The error to add.
     */
    withException(err: Error): LogEntry;

    /**
     * Adds an arbitrary object.
     *
     * @param obj The object to add.
     */
    withObject(obj: object): LogEntry;
  }

  /** Gets the global logger instance. */
  function getLog(): Logger;

  interface Subscription {
    /** Unsubscribe your callback function from the event */
    unsubscribe: Function;
  }

  // Stream Infrastructure Types
  interface StreamMessage {
    event?: string;
    data?: unknown;
    [key: string]: unknown;
  }

  type StreamMessageHandler = (message: MessageEvent<StreamMessage>) => void;
  type StreamEventHandler = (data: unknown, eventName?: string) => void;

  // Stream Infrastructure Classes
  abstract class Stream {
    /** Send a message to the stream. Must be implemented by subclasses. */
    abstract send(message: StreamMessage): void;
    
    /** Provide a method to be called when messages are received from this stream. Must be implemented by subclasses. */
    abstract onMessage(f: StreamMessageHandler): void;
  }

  class NullStream extends Stream {
    onMessage(f: StreamMessageHandler): void;
    send(message: StreamMessage): void;
  }

  class WindowStream extends Stream {
    constructor(win: Window, domain?: string);
    send(message: StreamMessage): void;
    onMessage(f: StreamMessageHandler): void;
  }

  class WindowIOStream extends Stream {
    constructor(inputwin: Window, outputwin: Window, domain?: string);
    send(message: StreamMessage): void;
    onMessage(f: StreamMessageHandler): void;
  }

  class PortStream extends Stream {
    constructor(port: MessagePort);
    send(message: StreamMessage): void;
    onMessage(f: StreamMessageHandler): void;
    getId(): string;
  }

  class StreamMultiplexer extends Stream {
    constructor(streams?: Stream[]);
    send(message: StreamMessage): void;
    onMessage(f: StreamMessageHandler): void;
    addStream(stream: Stream): void;
    removeStream(stream: Stream): void;
    getStreams(): Stream[];
    getStreamForPort(port: MessagePort): Stream | null;
  }

  class Conduit {
    constructor(name: string, upstream?: Stream, downstream?: Stream);
    onUpstream(eventName: string, f: StreamEventHandler): Subscription;
    onAllUpstream(f: StreamEventHandler): Subscription;
    onDownstream(eventName: string, f: StreamEventHandler): Subscription;
    onAllDownstream(f: StreamEventHandler): Subscription;
    sendUpstream(eventName: string, data?: unknown): void;
    sendDownstream(eventName: string, data?: unknown): void;
    passUpstream(): StreamEventHandler;
    passDownstream(): StreamEventHandler;
    shutdown(): void;
    setActive(): void;
    setInactive(): void;
  }

  class IFrameConduit extends Conduit {
    constructor(name: string, window: Window, iframe: HTMLIFrameElement, domain?: string);
  }

  class GRProxyIframeConduit {
    constructor(window: Window, iframes: HTMLIFrameElement[], defaultActiveCCPUrl: string);
    onUpstream(eventName: string, f: StreamEventHandler): Subscription;
    onAllUpstream(f: StreamEventHandler): Subscription;
    onDownstream(eventName: string, f: StreamEventHandler): Subscription;
    onAllDownstream(f: StreamEventHandler): Subscription;
    sendUpstream(eventName: string, data?: unknown): void;
    sendDownstream(eventName: string, data?: unknown): void;
    relayUpstream(eventName: string): void;
    getAllConduits(): Conduit[];
    setActiveConduit(activeRegionUrl: string): void;
    getActiveConduit(): Conduit;
    getInactiveConduit(): Conduit;
    getOtherConduit(conduit: Conduit): Conduit;
    getConduitByRegion(region: string): Conduit | undefined;
    getConduitByName(name: string): Conduit | undefined;
  }

  /**
   * The EmailConnection API provides action methods (no event subscriptions) which can be called to manipulate the state of a particular email connection within a contact.
   */
  class EmailConnection extends BaseConnection {
    /** Returns the `MediaType` enum value: `"email"`. */
    getMediaType(): MediaType.EMAIL;
  }

  /**
   * Sends activity signals indicating
   * that the agent is active
   */
  function sendActivity(): void;

}
