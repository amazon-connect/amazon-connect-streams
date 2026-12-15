/*
 * Copyright 2014-2017 Amazon.com, Inc. or its affiliates. All Rights Reserved.
 *
 * SPDX-License-Identifier: Apache-2.0
 */
(function () {
  var global = this || globalThis;
  var connect = global.connect || {};
  global.connect = connect;
  global.lily = connect;

  // How frequently softphone logs should be collected and reported to shared worker.
  var SOFTPHONE_LOG_REPORT_INTERVAL_MILLIS = 5000;

  // How frequently logs should be collected and sent downstream
  var LOGS_REPORT_INTERVAL_MILLIS = 5000;

  // The default log roll interval (30min)
  var DEFAULT_LOG_ROLL_INTERVAL = 1800000;

  // Hard ceiling on retained _logs entries; the time-based roll alone lets a long, high-volume
  // session grow the buffer to hundreds of MB and OOM-crash 4GB devices.
  var DEFAULT_LOG_MAX_LENGTH = 5000;
  // Slack above the cap so eviction batches (amortized O(1)) instead of shifting on every push.
  var LOG_EVICTION_BATCH_SIZE = 100;

  // Relayed entries that sendInternalLogEntryToServer drops: the Voice ID getSpeakerId success
  // entry, before and after its "[VoiceId]" prefix was added.
  const RELAYED_LOG_TEXTS_TO_DROP = ["getSpeakerId succeeded", "[VoiceId] getSpeakerId succeeded"];

  /**
   * An enumeration of common logging levels.
   */
  var LogLevel = {
    TEST: "TEST",
    TRACE: "TRACE",
    DEBUG: "DEBUG",
    INFO: "INFO",
    LOG: "LOG",
    WARN: "WARN",
    ERROR: "ERROR",
    CRITICAL: "CRITICAL"
  };

  /**
   * An enumeration of common logging components.
   */
  var LogComponent = {
    CCP: "ccp",
    SOFTPHONE: "softphone",
    CHAT: "chat",
    TASK: "task"
  };

  /**
   * The numeric order of the logging levels above.
   * They are spaced to allow the addition of other log
   * levels at a later time.
   */
  var LogLevelOrder = {
    TEST: 0,
    TRACE: 10,
    DEBUG: 20,
    INFO: 30,
    LOG: 40,
    WARN: 50,
    ERROR: 100,
    CRITICAL: 200

  };

  /**
   * An enumeration of logging context layers.
   */
    var LogContextLayer = {
      CCP: "CCP",
      CRM: "CRM"
    }

  /**
   * A map from log level to console logger function.
   */
  var CONSOLE_LOGGER_MAP = {
    TRACE: function (text) { console.info(text); },
    DEBUG: function (text) { console.info(text); },
    INFO: function (text) { console.info(text); },
    LOG: function (text) { console.log(text); },
    TEST: function (text) { console.log(text); },
    WARN: function (text) { console.warn(text); },
    ERROR: function (text) { console.error(text); },
    CRITICAL: function (text) { console.error(text); }
  };

  const REDACTED_STRING = "[redacted]";

  /**
  * Checks if it is a valid log component enum
  */

  var isValidLogComponent = function (component) {
    return Object.values(LogComponent).indexOf(component) !== -1;
  };

  /**
  * Extract the custom arguments as required by the logger
  */
  var extractLoggerArgs = function (loggerArgs) {
    var args = Array.prototype.slice.call(loggerArgs, 0);
    var firstArg = args.shift();
    var format;
    var component;

    if (isValidLogComponent(firstArg)) {
      component = firstArg;
      format = args.shift();
    } else {
      //default to CCP component
      format = firstArg;
      component = LogComponent.CCP;
    }

    return {
      format: format,
      component: component,
      args: args
    };
  };

  /**
   * A log entry.
   *
   * @param component The logging component.
   * @param level The log level of this log entry.
   * @param text The text contained in the log entry.
   * @param loggerId The root logger id.
   *
   * Log entries are aware of their timestamp, order,
   * and can contain objects and exception stack traces.
   */
  var LogEntry = function (component, level, text, loggerId, tabId, contextLayer) {
    this.component = component;
    this.level = level;
    this.text = text;
    this.time = new Date();
    this.tabId = tabId ===  null ? null : tabId ? tabId : connect.core.tabId;
    this.exception = null;
    this.objects = [];
    this.line = 0;
    this.agentResourceId = null;
    try {
      if (connect.agent.initialized){
        this.agentResourceId = new connect.Agent()._getResourceId();
      }
    } catch(e) {
      console.log("Issue finding agentResourceId: ", e); //can't use our logger here as we might infinitely attempt to log this error.
    }
    this.loggerId = loggerId;
    if (contextLayer) {
      this.contextLayer = contextLayer;
    } else {
      if (connect.isCRM()) {
        this.contextLayer = LogContextLayer.CRM;
      } else if (connect.isCCP()) {
        this.contextLayer = LogContextLayer.CCP;
      }
    }
  };

  LogEntry.fromObject = function (obj) {
    var tabId = obj.tabId || null;
    var contextLayer = obj.contextLayer || null;
    var entry = new LogEntry(LogComponent.CCP, obj.level, obj.text, obj.loggerId, tabId, contextLayer);

    // Required to check for Date objects sent across frame boundaries
    if (Object.prototype.toString.call(obj.time) === '[object Date]') {
      entry.time = new Date(obj.time.getTime());
    } else if (typeof obj.time === 'number') {
      entry.time = new Date(obj.time);
    } else if (typeof obj.time === 'string') {
      entry.time = Date.parse(obj.time);
    } else {
      entry.time = new Date();
    }
    entry.exception = obj.exception;
    entry.objects = obj.objects;
    return entry;
  };

  // Guards against unbounded recursion in redactSensitiveInfo when a logged
  // object contains a circular reference or is pathologically deep. Without
  // these, a single such object blows the call stack before the log entry is
  // ever recorded, taking down CCP initialization with it (GitHub #1096).
  var REDACT_MAX_DEPTH = 200;

  // A customer's ringtoneUrl can be a presigned S3 URL whose query string holds
  // X-Amz-Security-Token and the signature, so a logged ringtoneUrl keeps only the
  // part before "?" or "#". String() also covers a value that is not a string but
  // still plays, such as an array or a String object. It throws for an object with
  // no usable toString or valueOf, and a log line must not throw.
  const withoutUrlQuery = (value) => {
    try {
      return String(value).split(/[?#]/, 1)[0];
    } catch {
      return "[unloggable ringtoneUrl]";
    }
  };

  /**
   * Private method to remove sensitive info from client log
   */
  var redactSensitiveInfo = function(data, _seen, _depth, parentKey = "") {
    var authTokenRegex = /(AuthToken.*)/gi;
    var e164NumberFormatRegex = /Phone number.*/gi;
    var sendDigtRegex = /Send digit.*/gi
    var connectionAuthTokenRegex = /ConnectionAuthenticationToken.*/gi
    var credentialRegex = /("credential":")([^"]*)"/
    var emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const redactedFields = ["quickconnectname", "token", "login", "credential", "internalip", "authtoken", "phonenumber", "firstname", "lastname", "emailaddress", "address", "displayname", "agentname", "description", "name", "value", "summary", "queue.name", "customerid", "speakerid", "customerspeakerid", "presignedurl"];
    const condenseField = ["connect:purpose", "connect:contactexpiry", "contactverification"];
    // Parents whose "name" is a type, not customer data, and so is kept. An
    // Error's name is its class - TimeoutError, ConnectError - which is where
    // triage of an SDK request failure starts. Redacting it also protected
    // nothing, because the class name is already spelled out in the accompanying
    // unredacted "stack" ("Error: timeout\n    at ...").
    const keepNameForParents = ["error"];
    if(data && typeof data === 'object') {
      // Cycle + depth guard. _seen tracks the ancestor objects on the current
      // path so a back-reference is skipped rather than followed forever;
      // _depth caps runaway nesting. Both are seeded on the top-level call.
      var seen = _seen || new WeakSet();
      var depth = _depth || 0;
      if (seen.has(data) || depth >= REDACT_MAX_DEPTH) {
        return;
      }
      seen.add(data);
      // An array index says nothing about what it holds, so elements inherit the
      // array's own key as their parent.
      const isArray = Array.isArray(data);
      Object.keys(data).forEach(function(key) {
        const childParentKey = isArray ? parentKey : key.toLowerCase();
        if (key.toLowerCase() === "ringtoneurl" && data[key] !== null && data[key] !== undefined) {
          data[key] = withoutUrlQuery(data[key]);
        } else if (condenseField.includes(key.toLowerCase())) {
            data[key] = "[condensed]";
        } else if (typeof data[key] === 'object') {
          if(key === "attributes") {
            data[key] = REDACTED_STRING; //we want to redact the entire attributes object
          } else if (key === "state") {
            return; // don't redact agent availability status name
          } else {
            redactSensitiveInfo(data[key], seen, depth + 1, childParentKey);
          }
        } else if(typeof data[key] === 'string') {
          if (key === "url" || key === "text") {
            data[key] = data[key].replace(authTokenRegex, REDACTED_STRING);
            //to remove all traces of phone numbers
            data[key] = data[key].replace(e164NumberFormatRegex, "phone number" + REDACTED_STRING);
            data[key] = data[key].replace(sendDigtRegex, "send digit " + REDACTED_STRING);
            data[key] = data[key].replace(connectionAuthTokenRegex, REDACTED_STRING);
            data[key] = data[key].replace(emailRegex, "email address " + REDACTED_STRING);
          } else if (redactedFields.includes(key.toLowerCase()) &&
              !(key.toLowerCase() === "name" && keepNameForParents.includes(parentKey))) {
            data[key] = REDACTED_STRING;
          } else if ("callconfigjson"===key.toLowerCase()) {
            // we need to redact the credential in call config json
            data[key] = data[key].replace(credentialRegex, (match, key, value) => {
              return key + REDACTED_STRING + '"';
            });
          }
        }
      });
    }
  }

  /**
   * Pulls the type, message, and stack trace
   * out of the given exception for JSON serialization.
   */
  var LoggedException = function (e) {
    this.type = (e instanceof Error) ? e.name : e.code || Object.prototype.toString.call(e);
    this.message = e.message;
    this.stack = [];
    if (e.stack){
      try {
          if (Array.isArray(e.stack)) {
              this.stack = e.stack;
          } else if (typeof e.stack === 'object') {
              this.stack = [JSON.stringify(e.stack)];
          } else if (typeof e.stack === 'string') {
              this.stack = e.stack.split('\n');
          }
      } catch {}
    }
  };

  /**
   * Minimally stringify this log entry for printing
   * to the console.
   */
  LogEntry.prototype.toString = function () {
    return connect.sprintf("[%s] [%s] [%s]: %s",
      this.getTime() && this.getTime().toISOString ? this.getTime().toISOString() : "???",
      this.getLevel(),
      this.getAgentResourceId(),
      this.getText());
  };

  /**
   * Get the log entry timestamp.
   */
  LogEntry.prototype.getTime = function () {
    return this.time;
  };

  LogEntry.prototype.getAgentResourceId = function () {
    return this.agentResourceId;
  }

  LogEntry.prototype.getTabId = function() {
    return this.tabId;
  }

  LogEntry.prototype.getContextLayer = function() {
    return this.contextLayer;
  }

  /**
   * Get the level of the log entry.
   */
  LogEntry.prototype.getLevel = function () {
    return this.level;
  };

  /**
   * Get the log entry text.
   */
  LogEntry.prototype.getText = function () {
    return this.text;
  };

  /**
   * Get the log entry component.
   */
  LogEntry.prototype.getComponent = function () {
    return this.component;
  };

  /**
   * Add an exception stack trace to this log entry.
   * A log entry may contain only one exception stack trace.
   */
  LogEntry.prototype.withException = function (e) {
    this.exception = new LoggedException(e);
    return this;
  };

  /**
   * Add an arbitrary object to the log entry.  A log entry
   * may contain any number of objects.
   */
  LogEntry.prototype.withObject = function (obj) {
    var copiedObj = connect.deepcopy(obj);
    redactSensitiveInfo(copiedObj);
    this.objects.push(copiedObj);
    return this;
  };

  /**
   * Add a cross origin event object to the log entry.  A log entry
   * may contain any number of objects.
   */
   LogEntry.prototype.withCrossOriginEventObject = function (obj) {
    var copiedObj = connect.deepcopyCrossOriginEvent(obj);
    redactSensitiveInfo(copiedObj);
    this.objects.push(copiedObj);
    return this;
  };

  /**
   * Indicate that this log entry should be sent to the server
   * NOTE: This should be used for internal logs only
   */
  LogEntry.prototype.sendInternalLogToServer = function () {
    connect.getLog()._serverBoundInternalLogs.push(this);

    // BROADCAST: Sync server-bound logs for backend publishing
    if (connect.isCRM() && this.loggerId === connect.getLog().getLoggerId()) {
      try {
        connect.core.getUpstream().sendUpstream(connect.EventType.BROADCAST, {
          event: connect.EventType.SERVER_BOUND_INTERNAL_LOG,
          data: this
        });
      } catch (e) {
        // Silently ignore broadcast failures - log is already stored locally
      }
    }

    return this;
  };

  /**
   * The logger instance.
   */
  var Logger = function () {
    this._logs = [];
    this._rolledLogs = [];
    this._logsToPush = [];
    this._serverBoundInternalLogs = [];
    this._echoLevel = LogLevelOrder.WARN;
    this._logLevel = LogLevelOrder.INFO;
    this._lineCount = 0;
    this._logRollInterval = 0;
    this._logRollTimer = null;
    this._logMaxLength = DEFAULT_LOG_MAX_LENGTH;
    this._loggerId = new Date().getTime() + "-" + Math.random().toString(36).slice(2);
    this.setLogRollInterval(DEFAULT_LOG_ROLL_INTERVAL);
    this._startLogIndexToPush = 0;
  };

  /**
   * Sets the interval in milliseconds that the logs will be rotated.
   * Logs are rotated out completely at the end of the second roll
   * and will eventually be garbage collected.
   */
  Logger.prototype.setLogRollInterval = function (interval) {
    var self = this;

    if (!(this._logRollTimer) || interval !== this._logRollInterval) {
      if (this._logRollTimer) {
        global.clearInterval(this._logRollTimer);
      }
      this._logRollInterval = interval;
      this._logRollTimer = global.setInterval(function () {
        self._rolledLogs = self._logs;
        self._logs = [];
        self._startLogIndexToPush = 0;
        self.info("Log roll interval occurred.");
      }, this._logRollInterval);
    } else {
      this.warn("Logger is already set to the given interval: %d", this._logRollInterval);
    }
  };

  // Sets the max entries retained in _logs (oldest evicted first). Expects a positive number.
  Logger.prototype.setLogMaxLength = function (maxLength) {
    if (typeof maxLength === "number" && maxLength > 0) {
      this._logMaxLength = maxLength;
      this.enforceLogMaxLength(true);
    } else {
      this.warn("Ignoring invalid log max length: %s", maxLength);
    }
  };

  // Evicts oldest _logs entries once over the cap; batched by default, immediate=true trims now.
  Logger.prototype.enforceLogMaxLength = function (immediate) {
    var overshoot = immediate ? 0 : LOG_EVICTION_BATCH_SIZE;
    if (this._logs.length > this._logMaxLength + overshoot) {
      this._logs.splice(0, this._logs.length - this._logMaxLength);
    }
  };

  /**
   * Set the log level.  This is the minimum level at which logs will
   * be kept for later archiving.
   */
  Logger.prototype.setLogLevel = function (level) {
    if (level in LogLevelOrder) {
      this._logLevel = LogLevelOrder[level];
    } else {
      throw new Error("Unknown logging level: " + level);
    }
  };

  /**
   * Set the echo level.  This is the minimum level at which logs will
   * be printed to the javascript console.
   */
  Logger.prototype.setEchoLevel = function (level) {
    if (level in LogLevelOrder) {
      this._echoLevel = LogLevelOrder[level];
    } else {
      throw new Error("Unknown logging level: " + level);
    }
  };

  /**
   * Write a particular log entry.
   *
   * @param level The logging level of the entry.
   * @param text The text contents of the entry.
   *
   * @returns The new log entry.
   */
  Logger.prototype.write = function (component, level, text) {
    var logEntry = new LogEntry(component, level, text, this.getLoggerId());
    redactSensitiveInfo(logEntry);
    this.addLogEntry(logEntry);
    return logEntry;
  };

  Logger.prototype.addLogEntry = function (logEntry) {
    // Call this second time as in some places this function is called directly
    redactSensitiveInfo(logEntry);
    this._logs.push(logEntry);
    // Bound the buffer so a long-lived, high-volume session cannot grow it without limit.
    this.enforceLogMaxLength();

    // BROADCAST: Sync CRM layer logs between CCPs
    if (connect.isCRM() && logEntry.loggerId === this.getLoggerId()) {
      try {
        connect.core.getUpstream().sendUpstream(connect.EventType.BROADCAST, {
          event: connect.EventType.LOG,
          data: logEntry
        });
      } catch (e) {
        // Silently ignore broadcast failures - log is already stored locally
      }
    }

    //For now only send softphone logs only.
    //TODO add CCP logs once we are sure that no sensitive data is being logged.
    if (LogComponent.SOFTPHONE === logEntry.component) {
      this._logsToPush.push(logEntry);
    }

    if (logEntry.level in LogLevelOrder &&
      LogLevelOrder[logEntry.level] >= this._logLevel) {

      if (LogLevelOrder[logEntry.level] >= this._echoLevel) {
        CONSOLE_LOGGER_MAP[logEntry.getLevel()](logEntry.toString());
      }

      logEntry.line = this._lineCount++;
    }
  };

  Logger.prototype.sendInternalLogEntryToServer = function (logEntry) {
    // An older customer Streams logs the whole GetContact response on this entry, and its
    // "attributes.<name>" keys hold contact attribute values that redaction does not match.
    // Drop the entry instead of forwarding it to the server.
    if (logEntry && RELAYED_LOG_TEXTS_TO_DROP.indexOf(logEntry.text) !== -1) {
      return;
    }
    // Entries forwarded from the worker or the CRM page come from builds that may not
    // redact (an older customer Streams still logs the full ringtoneUrl), so redact
    // again before the entry is queued for the server, as addLogEntry does.
    redactSensitiveInfo(logEntry);
    this._serverBoundInternalLogs.push(logEntry);

    if (logEntry.level in LogLevelOrder &&
      LogLevelOrder[logEntry.level] >= this._logLevel) {

      if (LogLevelOrder[logEntry.level] >= this._echoLevel) {
        CONSOLE_LOGGER_MAP[logEntry.getLevel()](logEntry.toString());
      }

      logEntry.line = this._lineCount++;
    }
  };

  /**
   * Remove all objects from all log entries.
   */
  Logger.prototype.clearObjects = function () {
    for (var x = 0; x < this._logs.length; x++) {
      if (this._logs[x].objects) {
        delete this._logs[x].objects;
      }
    }
  };

  /**
   * Remove all exception stack traces from the log entries.
   */
  Logger.prototype.clearExceptions = function () {
    for (var x = 0; x < this._logs.length; x++) {
      if (this._logs[x].exception) {
        delete this._logs[x].exception;
      }
    }
  };

  Logger.prototype.trace = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.TRACE, connect.vsprintf(logArgs.format, logArgs.args));
  };

  Logger.prototype.debug = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.DEBUG, connect.vsprintf(logArgs.format, logArgs.args));
  };

  Logger.prototype.info = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.INFO, connect.vsprintf(logArgs.format, logArgs.args));
  };

  Logger.prototype.log = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.LOG, connect.vsprintf(logArgs.format, logArgs.args));
  };

  Logger.prototype.test = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.TEST, connect.vsprintf(logArgs.format, logArgs.args));
  };

  Logger.prototype.warn = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.WARN, connect.vsprintf(logArgs.format, logArgs.args));
  };

  Logger.prototype.error = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.ERROR, connect.vsprintf(logArgs.format, logArgs.args));
  };

  Logger.prototype.critical = function () {
    var logArgs = extractLoggerArgs(arguments);
    return this.write(logArgs.component, LogLevel.ERROR, connect.vsprintf(logArgs.format, logArgs.args));
  };

  /**
   * Create a string representation of the logger contents.
   */
  Logger.prototype.toString = function () {
    var lines = [];
    for (var x = 0; x < this._logs.length; x++) {
      lines.push(this._logs[x].toString());
    }

    return lines.join("\n");
  };

  /**
   * Download/Archive logs to a file,
   * By default, it returns all logs.
   * To filter logs by the minimum log level set by setLogLevel or the default set in _logLevel,
   * pass in filterByLogLevel to true in options
   *
   * @param options download options [Object|String].
   * - of type Object:
   *   { logName: 'my-log-name',
   *     filterByLogLevel: false, //download all logs
   *   }
   * - of type String (for backward compatibility), the file's name
   */
  Logger.prototype.download = function(options) {
    var logName = 'agent-log';
    var filterByLogLevel = false;
    // This will only be set to true on the CRM layer when GlobalResiliency is enabled
    var isGlobalResiliency = connect?.globalResiliency?.globalResiliencyEnabled === true;

    if (typeof options === 'object' && options !== null) {
      logName = options.logName || logName;
      filterByLogLevel = options.filterByLogLevel || filterByLogLevel;
    }
    else if (typeof options === 'string') {
      logName = options || logName;
    }

    if (isGlobalResiliency){
      // Three CCP logs will be downloaded in Global Resiliency
      // One from each CCP which contains CCP logs + CRM from time of initialization of CCP onwards
      // This is done when connect.globalResiliency._downloadCCPLogs(); is called
      // CRM layer which contains all CRM logs and all CCP logs, retrieved in the remainder of this function.
      connect.globalResiliency._downloadCCPLogs();

      logName = "crm-" + logName;
    }

    var self = this;
    var logs = this._rolledLogs.concat(this._logs);
    if (filterByLogLevel) {
      logs = logs.filter(function(entry) {
        return LogLevelOrder[entry.level] >= self._logLevel;
      });
    }

    var logBlob = new global.Blob([JSON.stringify(logs, undefined, 4)], ['text/plain']);
    var downloadLink = document.createElement('a');
    var logName = logName || 'agent-log';
    downloadLink.href = global.URL.createObjectURL(logBlob);
    downloadLink.download = logName + '.txt';
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  Logger.prototype.scheduleUpstreamLogPush = function (conduit) {
    if (!connect.upstreamLogPushScheduled) {
      connect.upstreamLogPushScheduled = true;
      /** Schedule pushing logs frequently to sharedworker upstream, sharedworker will report to the CTI backend*/
      global.setInterval(connect.hitch(this, this.reportMasterLogsUpStream, conduit), SOFTPHONE_LOG_REPORT_INTERVAL_MILLIS);
    }
  };

  Logger.prototype.reportMasterLogsUpStream = function (conduit) {
    var logsToPush = this._logsToPush.slice();
    this._logsToPush = [];
    connect.ifMaster(connect.MasterTopics.SEND_LOGS, function () {
      if (logsToPush.length > 0) {
        conduit.sendUpstream(connect.EventType.SEND_LOGS, logsToPush);
      }
    });
  };

  Logger.prototype.getLoggerId = function () {
    return this._loggerId;
  };

  Logger.prototype.scheduleDownstreamClientSideLogsPush = function () {
    global.setInterval(connect.hitch(this, this.pushClientSideLogsDownstream), LOGS_REPORT_INTERVAL_MILLIS);
  }

  Logger.prototype.pushClientSideLogsDownstream = function () {
    var logs = [];

    // We do not send a request if we have less than 50 records so that we minimize the number of
    // requests per second.
    // 500 is the max we accept on the server.
    // We chose 500 because this is the limit imposed by Firehose for a put batch request
    if (this._serverBoundInternalLogs.length < 50) {
      return;
    } else if (this._serverBoundInternalLogs.length > 500) {
      logs = this._serverBoundInternalLogs.splice(0, 500);
    } else {
      logs = this._serverBoundInternalLogs;
      this._serverBoundInternalLogs = [];
    }

    connect.publishClientSideLogs(logs);
  }

  var DownstreamConduitLogger = function (conduit) {
    Logger.call(this);
    this.conduit = conduit;

    global.setInterval(connect.hitch(this, this._pushLogsDownstream),
      DownstreamConduitLogger.LOG_PUSH_INTERVAL);

    // Disable log rolling, we will purge our own logs once they have
    // been pushed downstream.
    global.clearInterval(this._logRollTimer);
    this._logRollTimer = null;
  };
  // How frequently logs should be collected and delivered downstream.
  DownstreamConduitLogger.LOG_PUSH_INTERVAL = 1000;
  DownstreamConduitLogger.prototype = Object.create(Logger.prototype);
  DownstreamConduitLogger.prototype.constructor = DownstreamConduitLogger;

  DownstreamConduitLogger.prototype.pushLogsDownstream = function (logs) {
    var self = this;
    logs.forEach(function (log) {
      self.conduit.sendDownstream(connect.EventType.LOG, log);
    });
  };

  DownstreamConduitLogger.prototype._pushLogsDownstream = function () {
    var self = this;

    this._logs.forEach(function (log) {
      self.conduit.sendDownstream(connect.EventType.LOG, log);
    });
    this._logs = [];

    for (var i = 0; i < this._serverBoundInternalLogs.length; i++) {
      this.conduit.sendDownstream(connect.EventType.SERVER_BOUND_INTERNAL_LOG, this._serverBoundInternalLogs[i]);
    }

    this._serverBoundInternalLogs = [];
  };

  /**
   * Wrap a function with try catch block
   */
  var tryCatchWrapperMethod = function (fn) {
    var wrappedfunction = function() {
      try {
        return fn.apply(this, arguments);
      } catch (e) {
        // Since this wraps Logger class, we can only print it in the console and eat it.
        CONSOLE_LOGGER_MAP.ERROR(e);
      }
    }
    return wrappedfunction;
  }
  /**
   * This is a wrapper method to wrap each function
   * in an object with try catch block.
   */
  var tryCatchWrapperObject = function (obj) {
    for (var method in obj) {
      if (typeof(obj[method]) === 'function') {
        obj[method] = tryCatchWrapperMethod(obj[method]);
      }
    }
  }

  /** Create the singleton logger instance. */
  connect.rootLogger = new Logger();
  tryCatchWrapperObject(connect.rootLogger);


  /** Fetch the singleton logger instance. */
  var getLog = function () {
    return connect.rootLogger;
  };

  connect = connect || {};
  connect.getLog = getLog;
  connect.LogEntry = LogEntry;
  connect.Logger = Logger;
  connect.LogLevel = LogLevel;
  connect.LogComponent = LogComponent;
  connect.DownstreamConduitLogger = DownstreamConduitLogger;
})();
