// Streams 1.6.8-1.7.4 on a CRM page logs every postMessage from another window as
// "[Window IO Stream] message event came from somewhere other than the CCP iFrame", with the whole
// message data. The CCP must drop that line when the CRM page forwards it, and keep every other line.

const { defaultParams, installCoreMocks, setLocation } = require('./core-test-helpers');

const WINDOW_IO_TEXT = '[Window IO Stream] message event came from somewhere other than the CCP iFrame';
const CRM_DATA = { response: { recordName: 'Mary Lou', Phone: '+1 555-555-5555', Email: 'mary.lou@example.com' } };

const windowIoLog = (text = WINDOW_IO_TEXT) => ({
  level: 'WARN', component: 'ccp', text, loggerId: 'crm-1',
  objects: [{ data: CRM_DATA, origin: 'https://example.lightning.force.com' }],
});
const otherLog = (text = '[Ringtone] Ringtone is ready to play') => ({
  level: 'INFO', component: 'ccp', text, loggerId: 'crm-1', objects: [{ ringtoneType: 'voice' }],
});

describe('CCP drops the obsolete [Window IO Stream] line forwarded by an older CRM page', () => {
  beforeEach(() => {
    setLocation('http://localhost');
    jest.useFakeTimers();
    installCoreMocks();
    connect.getLog()._logs = [];
    connect.getLog()._serverBoundInternalLogs = [];
    jest.spyOn(connect.core, 'checkNotInitialized').mockReturnValue(true);
    jest.spyOn(connect, 'isFramed').mockReturnValue(true);
    connect.core.initSharedWorker(defaultParams());
    // Start each test from empty logs, so only the forwarded entries are checked.
    connect.getLog()._logs = [];
    connect.getLog()._serverBoundInternalLogs = [];
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const forwardServerBound = (logs) =>
    connect.core.getUpstream().downstreamBus.trigger(connect.EventType.SERVER_BOUND_INTERNAL_LOG, logs);
  // The CCP's own init logs can land at any time; check only the entries forwarded by the CRM page.
  const forwarded = (logs) => logs.filter((entry) => entry.loggerId !== connect.getLog().getLoggerId());
  const forwardLog = (log) => connect.core.getUpstream().downstreamBus.trigger(connect.EventType.LOG, log);

  it('does not send the line to the server and keeps the other forwarded lines', () => {
    forwardServerBound([windowIoLog(), otherLog()]);

    const serverBound = forwarded(connect.getLog()._serverBoundInternalLogs);
    expect(serverBound.map((entry) => entry.text)).toEqual(['[Ringtone] Ringtone is ready to play']);
    const sent = JSON.stringify(serverBound);
    ['Mary Lou', '555-555-5555', 'mary.lou@example.com', 'Window IO Stream'].forEach((value) =>
      expect(sent).not.toContain(value));
  });

  it('does not add the line to the CCP log and keeps the other forwarded lines', () => {
    forwardLog(windowIoLog());
    forwardLog(otherLog());

    expect(forwarded(connect.getLog()._logs).map((entry) => entry.text)).toEqual(['[Ringtone] Ringtone is ready to play']);
    const kept = JSON.stringify(connect.getLog()._logs);
    ['Mary Lou', '555-555-5555', 'mary.lou@example.com', 'Window IO Stream'].forEach((value) =>
      expect(kept).not.toContain(value));
  });

  // Both forwarding paths: the server-bound array and the single LOG entry.
  const paths = [
    ['server-bound logs', (log) => forwardServerBound([log]), () => connect.getLog()._serverBoundInternalLogs],
    ['logs', (log) => forwardLog(log), () => connect.getLog()._logs],
  ];

  describe.each(paths)('on the %s path', (_, forward, received) => {
    it.each([
      ['upper case', WINDOW_IO_TEXT.toUpperCase()],
      ['lower case', WINDOW_IO_TEXT.toLowerCase()],
      ['surrounding white space', `  ${WINDOW_IO_TEXT}\n`],
    ])('drops the line with %s', (__, text) => {
      forward(windowIoLog(text));
      expect(forwarded(received())).toHaveLength(0);
    });

    it.each([
      ['a longer line that quotes the text', `${WINDOW_IO_TEXT} (retry)`],
      ['a different [Window IO Stream] line', '[Window IO Stream] stream closed'],
    ])('keeps %s', (__, text) => {
      forward(otherLog(text));
      expect(forwarded(received()).map((entry) => entry.text)).toEqual([text]);
    });
  });
});
