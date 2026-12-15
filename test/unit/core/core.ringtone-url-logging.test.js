// The softphone manager and ringtone engine logs must not carry the query string
// of a presigned ringtoneUrl (X-Amz-Security-Token and signature), while the
// engines and the stored params still get the full URL.

const {
  commonAfterEach,
  defaultParams,
  installCoreMocks,
  setLocation,
} = require('./core-test-helpers');

const RINGTONE_PATH = 'https://example-bucket.s3.us-west-2.amazonaws.com/ringtones/ring.mp3';
const PRESIGNED_RINGTONE_URL =
  `${RINGTONE_PATH}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=FAKECREDENTIAL` +
  '&X-Amz-Security-Token=FAKESECURITYTOKEN&X-Amz-Signature=FAKESIGNATURE';
const QUERY_MARKERS = ['X-Amz-Security-Token', 'FAKESECURITYTOKEN', 'X-Amz-Signature', 'FAKESIGNATURE'];

const voiceEnabledConfig = {
  configuration: { routingProfile: { channelConcurrencyMap: { CHAT: 0, VOICE: 1 } } },
};

const logEntriesWithText = (text) => connect.getLog()._logs.filter((entry) => entry.text === text);

const expectSingleEntryWithoutQuery = (text) => {
  const entries = logEntriesWithText(text);
  expect(entries).toHaveLength(1);
  const logged = JSON.stringify(entries[0].objects);
  expect(logged).toContain(RINGTONE_PATH);
  QUERY_MARKERS.forEach((marker) => expect(logged).not.toContain(marker));
  // No other log entry in the same flow may carry the query string either.
  const allLogs = JSON.stringify(connect.getLog()._logs);
  QUERY_MARKERS.forEach((marker) => expect(allLogs).not.toContain(marker));
  return entries[0].objects[0];
};

const useUpstreamOnEventBus = () => {
  jest.spyOn(connect.core, 'getUpstream').mockReturnValue({
    onUpstream: (event, fn) => connect.core.eventBus.subscribe(event, fn),
    upstreamBus: connect.core.eventBus,
    sendUpstream: jest.fn(),
    sendDownstream: jest.fn(),
  });
};

const setupFramedCcp = () => {
  setLocation('http://localhost');
  connect.core.eventBus = new connect.EventBus();
  connect.agent.initialized = true;
  connect.getLog()._logs = [];
  jest.useFakeTimers();
  jest.spyOn(connect, 'isFramed').mockReturnValue(true);
  jest.spyOn(connect, 'isCCP').mockReturnValue(true);
  jest.spyOn(connect, 'publishMetric').mockImplementation(() => {});
  jest.spyOn(window.localStorage.__proto__, 'setItem').mockImplementation(() => {});
  jest.spyOn(window.localStorage.__proto__, 'removeItem').mockImplementation(() => {});
  useUpstreamOnEventBus();
};

afterEach(() => {
  jest.useRealTimers();
  commonAfterEach();
});

describe('[Softphone Manager] logs with a presigned ringtoneUrl', () => {
  beforeEach(() => {
    setupFramedCcp();
    connect.core._numOfInitSoftphoneManagerCalled = 0;
    connect.core.softphoneManager = null;
    jest.spyOn(connect.core, 'getAgentDataProvider').mockReturnValue({ getAgentData: () => voiceEnabledConfig });
    jest.spyOn(connect.Agent.prototype, 'isSoftphoneEnabled').mockReturnValue(true);
    jest.spyOn(connect, 'ifMaster').mockImplementation((_topic, fTrue) => fTrue && fTrue());
    jest.spyOn(connect, 'SoftphoneManager').mockImplementation(function () {});
  });

  it('logs the CONFIGURE data and the softphone params without the ringtoneUrl query string', () => {
    jest.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(null);
    const data = {
      softphone: { allowFramedSoftphone: true, ringtoneUrl: PRESIGNED_RINGTONE_URL },
      chat: { ringtoneUrl: PRESIGNED_RINGTONE_URL },
      ringtone: { voice: { ringtoneUrl: PRESIGNED_RINGTONE_URL } },
    };

    connect.core.initSoftphoneManager();
    connect.core.getEventBus().trigger(connect.EventType.CONFIGURE, data);

    const configureLog = expectSingleEntryWithoutQuery('[Softphone Manager] Configure event handler executed');
    expect(configureLog.data.softphone.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(configureLog.data.chat.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(configureLog.data.ringtone.voice.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(configureLog.data.softphone.allowFramedSoftphone).toBe(true);

    const competeLog = expectSingleEntryWithoutQuery('[Softphone Manager] competeForMasterOnAgentUpdate executed');
    expect(competeLog.softphoneParams.ringtoneUrl).toBe(RINGTONE_PATH);

    // The params used and stored keep the full presigned URL.
    expect(data.softphone.ringtoneUrl).toBe(PRESIGNED_RINGTONE_URL);
    const storedSoftphoneParams = window.localStorage.__proto__.setItem.mock.calls
      .map(([, value]) => value)
      .find((value) => value.includes('allowFramedSoftphone'));
    expect(JSON.parse(storedSoftphoneParams).ringtoneUrl).toBe(PRESIGNED_RINGTONE_URL);
  });

  it('logs the stored softphone params without the ringtoneUrl query string when CONFIGURE does not arrive', () => {
    jest.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(
      JSON.stringify({ allowFramedSoftphone: true, ringtoneUrl: PRESIGNED_RINGTONE_URL })
    );

    connect.core.initSoftphoneManager();
    connect.core.getUpstream().upstreamBus.trigger(connect.EventType.ACKNOWLEDGE, { id: 'portId' });
    jest.advanceTimersByTime(2100);

    const refreshLog = expectSingleEntryWithoutQuery(
      '[Softphone Manager] Embedded CCP is refreshed without configure message handler execution'
    );
    expect(refreshLog.softphoneParamsFromLocalStorage.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(refreshLog.softphoneParamsFromLocalStorage.allowFramedSoftphone).toBe(true);
    expectSingleEntryWithoutQuery('[Softphone Manager] competeForMasterOnAgentUpdate executed');
  });

  it('logs a ringtoneUrl without a query string unchanged, drops a fragment, and logs a non-string value as a string', () => {
    jest.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(null);
    const data = {
      softphone: { allowFramedSoftphone: true, ringtoneUrl: RINGTONE_PATH },
      chat: { ringtoneUrl: `${RINGTONE_PATH}#FAKEFRAGMENT` },
      task: { ringtoneUrl: null },
      email: { ringtoneUrl: 42 },
      pageOptions: { enableAudioDeviceSettings: true, list: [{ ringtoneUrl: PRESIGNED_RINGTONE_URL }] },
    };

    connect.core.initSoftphoneManager();
    connect.core.getEventBus().trigger(connect.EventType.CONFIGURE, data);

    const configureLog = expectSingleEntryWithoutQuery('[Softphone Manager] Configure event handler executed');
    expect(configureLog.data.softphone.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(configureLog.data.chat.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(configureLog.data.task.ringtoneUrl).toBeNull();
    expect(configureLog.data.email.ringtoneUrl).toBe('42');
    expect(configureLog.data.pageOptions.enableAudioDeviceSettings).toBe(true);
    expect(Array.isArray(configureLog.data.pageOptions.list)).toBe(true);
    expect(configureLog.data.pageOptions.list[0].ringtoneUrl).toBe(RINGTONE_PATH);
  });

  it('strips the query string from a ringtoneUrl given as an array or a String object', () => {
    jest.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(null);
    const data = {
      softphone: { allowFramedSoftphone: true, ringtoneUrl: [PRESIGNED_RINGTONE_URL] },
      // eslint-disable-next-line no-new-wrappers
      chat: { ringtoneUrl: new String(PRESIGNED_RINGTONE_URL) },
    };

    connect.core.initSoftphoneManager();
    connect.core.getEventBus().trigger(connect.EventType.CONFIGURE, data);

    const configureLog = expectSingleEntryWithoutQuery('[Softphone Manager] Configure event handler executed');
    expect(configureLog.data.softphone.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(configureLog.data.chat.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(data.softphone.ringtoneUrl).toEqual([PRESIGNED_RINGTONE_URL]);
  });

  it('logs a placeholder when ringtoneUrl cannot be made a string', () => {
    jest.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(null);
    const data = { softphone: { allowFramedSoftphone: true, ringtoneUrl: { toString: 1, valueOf: 1 } } };

    connect.core.initSoftphoneManager({ softphone: { ringtoneUrl: { toString: 1, valueOf: 1 } } });
    connect.core.getEventBus().trigger(connect.EventType.CONFIGURE, data);

    const configureLog = logEntriesWithText('[Softphone Manager] Configure event handler executed')[0].objects[0];
    expect(configureLog.data.softphone.ringtoneUrl).toBe('[unloggable ringtoneUrl]');
  });
});

describe('[RingtoneEngine] log with presigned ringtone URLs', () => {
  beforeEach(() => {
    setupFramedCcp();
    jest.spyOn(connect.core, 'getAgentDataProvider').mockReturnValue({ getAgentData: () => ({}) });
    jest.spyOn(connect, 'ifMaster').mockImplementation(() => {});
    jest.spyOn(connect, 'VoiceRingtoneEngine').mockImplementation(function () {});
    jest.spyOn(connect, 'AdditionalVoiceRingtoneEngine').mockImplementation(function () {});
    jest.spyOn(connect, 'QueueCallbackRingtoneEngine').mockImplementation(function () {});
    jest.spyOn(connect, 'ChatRingtoneEngine').mockImplementation(function () {});
    jest.spyOn(connect, 'TaskRingtoneEngine').mockImplementation(function () {});
    jest.spyOn(connect, 'EmailRingtoneEngine').mockImplementation(function () {});
    jest.spyOn(connect, 'AutoAcceptedRingtoneEngine').mockImplementation(function () {});
  });

  it('logs the params passed to initRingtoneEngines without the ringtoneUrl query string', () => {
    jest.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(null);
    const params = {
      softphone: { ringtoneUrl: PRESIGNED_RINGTONE_URL },
      ringtone: { voice: { ringtoneUrl: PRESIGNED_RINGTONE_URL } },
    };

    connect.core.initRingtoneEngines(params);

    const startedLog = expectSingleEntryWithoutQuery('[Ringtone Engine] initRingtoneEngine started');
    expect(startedLog.params.softphone.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(startedLog.params.ringtone.voice.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(params.softphone.ringtoneUrl).toBe(PRESIGNED_RINGTONE_URL);
  });

  it('logs the stored ringtone params without the ringtoneUrl query string', () => {
    const storedRingtones = {};
    ['voice', 'additionalVoice', 'queue_callback', 'chat', 'task', 'email', 'autoAcceptTone'].forEach((type) => {
      storedRingtones[type] = { disabled: false, ringtoneUrl: PRESIGNED_RINGTONE_URL };
    });
    jest.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(JSON.stringify(storedRingtones));

    connect.core.initRingtoneEngines({ ringtone: {} });
    connect.core.getEventBus().trigger(connect.EventType.ACKNOWLEDGE, { id: 'portId' });
    jest.advanceTimersByTime(110);

    const ringtoneLog = expectSingleEntryWithoutQuery(
      '[RingtoneEngine] Embedded CCP is refreshed without configure message & Initializing setupRingtoneEngines (Ringtone Engine) from localStorage ringtone params. '
    );
    expect(ringtoneLog.ringtone.voice.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(ringtoneLog.ringtone.queue_callback.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(ringtoneLog.ringtone.voice.disabled).toBe(false);
  });
});

describe('CCP-layer shared worker logs with a presigned ringtoneUrl', () => {
  beforeEach(() => {
    setLocation('http://localhost');
    jest.useFakeTimers();
    installCoreMocks();
    connect.getLog()._logs = [];
    jest.spyOn(connect.core, 'checkNotInitialized').mockReturnValue(true);
    connect.core.initSharedWorker(defaultParams());
  });

  afterEach(() => {
    connect.initCCPParams = undefined;
    connect.containerDiv = undefined;
  });

  it('logs initCCPParams without the ringtoneUrl query string when reauthenticateAfterLogout runs after terminate', () => {
    connect.initCCPParams = { ccpUrl: 'https://example.my.connect.aws/ccp-v2', softphone: { ringtoneUrl: PRESIGNED_RINGTONE_URL } };
    connect.containerDiv = document.createElement('div');
    connect.core.upstream = null;

    expect(() => connect.core.reauthenticateAfterLogout()).toThrow('Missing parameters to refresh CCP iframe');

    const errorLog = expectSingleEntryWithoutQuery('Cannot refresh CCP, missing initCCPParams, container div, and or upstream');
    expect(errorLog.initCCPParams.softphone.ringtoneUrl).toBe(RINGTONE_PATH);
    expect(connect.initCCPParams.softphone.ringtoneUrl).toBe(PRESIGNED_RINGTONE_URL);
  });

  it('drops the query string from server-bound log entries forwarded by the worker', () => {
    connect.getLog()._serverBoundInternalLogs = [];
    connect.core.getUpstream().upstreamBus.trigger(connect.EventType.SERVER_BOUND_INTERNAL_LOG, {
      level: 'INFO', text: 'worker entry', loggerId: 'worker-1',
      objects: [{ params: { softphone: { ringtoneUrl: PRESIGNED_RINGTONE_URL } } }],
    });

    const serverBound = connect.getLog()._serverBoundInternalLogs;
    expect(serverBound).toHaveLength(1);
    expect(serverBound[0].objects[0].params.softphone.ringtoneUrl).toBe(RINGTONE_PATH);
  });

  it('drops the query string from server-bound log entries sent by an older CRM page', () => {
    jest.spyOn(connect, 'isFramed').mockReturnValue(true);
    connect.getLog()._serverBoundInternalLogs = [];
    connect.core.getUpstream().downstreamBus.trigger(connect.EventType.SERVER_BOUND_INTERNAL_LOG, [
      { level: 'INFO', text: '[Ringtone Engine] initRingtoneEngine started', loggerId: 'crm-1',
        objects: [{ params: { softphone: { ringtoneUrl: PRESIGNED_RINGTONE_URL } } }] },
      { level: 'INFO', text: '[Ringtone] Ringtone is ready to play', loggerId: 'crm-1',
        objects: [{ ringtoneUrl: PRESIGNED_RINGTONE_URL, ringtoneType: 'voice' }] },
    ]);

    const serverBound = JSON.stringify(connect.getLog()._serverBoundInternalLogs);
    expect(connect.getLog()._serverBoundInternalLogs).toHaveLength(2);
    expect(serverBound).toContain(RINGTONE_PATH);
    QUERY_MARKERS.forEach((marker) => expect(serverBound).not.toContain(marker));
  });
});
