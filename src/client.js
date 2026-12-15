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

   /**---------------------------------------------------------------
    * enum ClientMethods
    */
   connect.ClientMethods = connect.makeEnum([
      'getAgentSnapshot',
      'putAgentState',
      'getAgentStates',
      'getDialableCountryCodes',
      'getRoutingProfileQueues',
      'getAgentPermissions',
      'getAgentConfiguration',
      'updateAgentConfiguration',
      'acceptContact',
      'createOutboundContact',
      'createTaskContact',
      'clearContact',
      'completeContact',
      'destroyContact',
      'rejectContact',
      'notifyContactIssue',
      'updateContactAttributes',
      'createAdditionalConnection',
      'destroyConnection',
      'holdConnection',
      'resumeConnection',
      'toggleActiveConnections',
      'conferenceConnections',
      'sendClientLogs',
      'sendDigits',
      'sendSoftphoneCallReport',
      'sendSoftphoneCallMetrics',
      'getEndpoints',
      'getNewAuthToken',
      'createTransport',
      'muteParticipant',
      'unmuteParticipant',
      'updateMonitorParticipantState',
      'pauseContact',
      'resumeContact',
      'addNewConnection',
      'transferContact'
   ]);

   /**---------------------------------------------------------------
    * enum AgentAppClientMethods
    */
   connect.AgentAppClientMethods = {
      GET_CONTACT: "AgentAppService.Lcms.getContact",
      DELETE_SPEAKER: "AgentAppService.VoiceId.deleteSpeaker",
      ENROLL_BY_SESSION: "AgentAppService.VoiceId.enrollBySession",
      EVALUATE_SESSION: "AgentAppService.VoiceId.evaluateSession",
      DESCRIBE_SPEAKER: "AgentAppService.VoiceId.describeSpeaker",
      OPT_OUT_SPEAKER: "AgentAppService.VoiceId.optOutSpeaker",
      UPDATE_VOICE_ID_DATA: "AgentAppService.Lcms.updateVoiceIdData",
      DESCRIBE_SESSION: "AgentAppService.VoiceId.describeSession",
      UPDATE_SESSION: "AgentAppService.VoiceId.updateSession",
      START_VOICE_ID_SESSION: "AgentAppService.Nasa.startVoiceIdSession",
      LIST_INTEGRATION_ASSOCIATIONS: "AgentAppService.Acs.listIntegrationAssociations"
   };

   /**---------------------------------------------------------------
    * enum MasterMethods
    */
   connect.MasterMethods = connect.makeEnum([
      'becomeMaster',
      'checkMaster'
   ]);

   /**---------------------------------------------------------------
    * enum TaskTemplatesClientMethods
    */
   connect.TaskTemplatesClientMethods = connect.makeEnum([
      'listTaskTemplates',
      'getTaskTemplate',
      'createTemplatedTask',
      'updateContact'
   ]);

   /**---------------------------------------------------------------
    * enum ApiProxyClientMethods
    */
   connect.ApiProxyClientMethods = {
      QR_INTEGRATION_EXISTS: 'qrIntegrationExists',
      QR_SEARCH_QUICK_RESPONSES: 'qrSearchQuickResponses',
      START_SCREEN_SHARING: "startScreenSharing",
    },

   /**---------------------------------------------------------------
    * client methods that are retryable
    */

   connect.RetryableClientMethodsList = [
      connect.ClientMethods.GET_AGENT_SNAPSHOT,
      connect.ClientMethods.GET_AGENT_CONFIGURATION,
      connect.ClientMethods.GET_AGENT_PERMISSIONS,
      connect.ClientMethods.GET_AGENT_STATES,
      connect.ClientMethods.GET_DIALABLE_COUNTRY_CODES,
      connect.ClientMethods.GET_ROUTING_PROFILE_QUEUES,
   ];

   /**---------------------------------------------------------------
   * retry error types
   */

   connect.RetryableErrors = connect.makeEnum([
      'unauthorized',
      'accessDenied'
   ]);

   /**---------------------------------------------------------------
    * retryStatus
    */

   connect.RetryStatus = connect.makeEnum([
      'retrying',
      'exhausted',
      'none'
   ]);

   /**---------------------------------------------------------------
    * abstract class ClientBase
    */
   var ClientBase = function () { };
   ClientBase.EMPTY_CALLBACKS = {
      success: function () { },
      failure: function () { }
   };

   ClientBase.prototype.call = function (method, paramsIn, callbacksIn) {
      connect.assertNotNull(method, 'method');
      var params = paramsIn || {};
      var callbacks = callbacksIn || ClientBase.EMPTY_CALLBACKS;
      this._callImpl(method, params, callbacks);
   };

   ClientBase.prototype._callImpl = function (method, params, callbacks) {
      throw new connect.NotImplementedError();
   };

   /**---------------------------------------------------------------
    * class NullClient extends ClientBase
    */
   var NullClient = function () {
      ClientBase.call(this);
   };
   NullClient.prototype = Object.create(ClientBase.prototype);
   NullClient.prototype.constructor = NullClient;

   NullClient.prototype._callImpl = function (method, params, callbacks) {
      if (callbacks && callbacks.failure) {
         var message = connect.sprintf('No such method exists on NULL client: %s', method);
         callbacks.failure(new connect.ValueError(message), { message: message });
      }
   };

   /**---------------------------------------------------------------
    * abstract class UpstreamConduitClientBase extends ClientBase
    */
   var UpstreamConduitClientBase = function (conduit, requestEvent, responseEvent) {
      ClientBase.call(this);
      this.conduit = conduit;
      this.requestEvent = requestEvent;
      this.responseEvent = responseEvent;
      this._requestIdCallbacksMap = {};

      this.conduit.onUpstream(responseEvent, connect.hitch(this, this._handleResponse));
   };

   UpstreamConduitClientBase.prototype = Object.create(ClientBase.prototype);
   UpstreamConduitClientBase.prototype.constructor = UpstreamConduitClientBase;

   UpstreamConduitClientBase.prototype._callImpl = function (method, params, callbacks) {
      var request = connect.EventFactory.createRequest(this.requestEvent, method, params);
      this._requestIdCallbacksMap[request.requestId] = callbacks;

      const methodsToSkip = [
         connect.ClientMethods.SEND_CLIENT_LOGS,
         connect.ClientMethods.SEND_SOFTPHONE_CALL_METRICS,
         connect.ClientMethods.SEND_SOFTPHONE_CALL_REPORT
      ];
      try {
         if (request.event === connect.EventType.API_REQUEST && !methodsToSkip.includes(request.method)) {
            // Request params can hold customer and agent data (dialed numbers, DTMF keys, desk phone,
            // search text, task references), so the trace logs the method only, never the params.
            connect.getLog().trace(`Sending API_REQUEST event for ${request.method} to upstream`).withObject({
               method: request.method,
               stack: (new Error()).stack
            }).sendInternalLogToServer();
         }
      } catch (err) {
         connect.getLog().error("Stack trace Log Failed").withObject({ err }).sendInternalLogToServer();
      }
      this.conduit.sendUpstream(request.event, request);
   };

   UpstreamConduitClientBase.prototype._getCallbacksForRequest = function (requestId) {
      var callbacks = this._requestIdCallbacksMap[requestId] || null;

      if (callbacks != null) {
         delete this._requestIdCallbacksMap[requestId];
      }

      return callbacks;
   };

   UpstreamConduitClientBase.prototype._handleResponse = function (data) {
      var callbacks = this._getCallbacksForRequest(data.requestId);
      if (callbacks == null) {
         return;
      }

      if (data.err && callbacks.failure) {
         callbacks.failure(data.err, data.data);

      } else if (callbacks.success) {
         callbacks.success(data.data);
      }
   };

   /**---------------------------------------------------------------
    * class UpstreamConduitClient extends ClientBase
    */
   var UpstreamConduitClient = function (conduit) {
      UpstreamConduitClientBase.call(this, conduit, connect.EventType.API_REQUEST, connect.EventType.API_RESPONSE);
   };
   UpstreamConduitClient.prototype = Object.create(UpstreamConduitClientBase.prototype);
   UpstreamConduitClient.prototype.constructor = UpstreamConduitClient;

   /**---------------------------------------------------------------
    * class ApiProxyClient extends ClientBase
    */
   var ApiProxyClient = function () {
      ClientBase.call(this);
      const bus = connect.core.getEventBus();
      bus.subscribe(connect.EventType.API_PROXY_RESPONSE, connect.hitch(this, this._handleResponse))
      this._requestIdCallbacksMap = {};
   };

   /**
    * An eventbus client/wrapper. Sends API_PROXY_REQUEST events and listens for API_PROXY_RESPONSE events.
    */
   ApiProxyClient.prototype = Object.create(ClientBase.prototype);
   ApiProxyClient.prototype.constructor = ApiProxyClient;

   ApiProxyClient.prototype._callImpl = function (method, params, callbacks) {
      var request = connect.EventFactory.createRequest(connect.EventType.API_PROXY_REQUEST, method, params);
      this._requestIdCallbacksMap[request.requestId] = callbacks;
      connect.core.getEventBus().trigger(connect.EventType.API_PROXY_REQUEST, request); //sends to CCP listener
   }

   ApiProxyClient.prototype._getCallbacksForRequest = function (requestId) {
      var callbacks = this._requestIdCallbacksMap[requestId] || null;
      if (callbacks != null) {
         delete this._requestIdCallbacksMap[requestId];
      }
      return callbacks;
   };

   ApiProxyClient.prototype._handleResponse = function (data) {
      var callbacks = this._getCallbacksForRequest(data.requestId);
      if (callbacks == null) {
         return;
      }
      if (data.err && callbacks.failure) {
         callbacks.failure(data.err, data.data);
      } else if (callbacks.success) {
         callbacks.success(data.data);
      }
   };

   /**---------------------------------------------------------------
    * class UpstreamConduitMasterClient extends ClientBase
    */
   var UpstreamConduitMasterClient = function (conduit) {
      UpstreamConduitClientBase.call(this, conduit, connect.EventType.MASTER_REQUEST, connect.EventType.MASTER_RESPONSE);
   };
   UpstreamConduitMasterClient.prototype = Object.create(UpstreamConduitClientBase.prototype);
   UpstreamConduitMasterClient.prototype.constructor = UpstreamConduitMasterClient;

   /**---------------------------------------------------------------
    * class AWSClient extends ClientBase
    */
   var AWSClient = function (authToken, region, endpointIn) {
      connect.assertNotNull(authToken, 'authToken');
      connect.assertNotNull(region, 'region');
      ClientBase.call(this);
      AWS.config.credentials = new AWS.Credentials({});
      AWS.config.region = region;
      this.authToken = authToken;
      var baseUrl = connect.getBaseUrl();
      var endpointUrl = endpointIn || (
         baseUrl.includes(".awsapps.com")
            ? baseUrl + '/connect/api'
            : baseUrl + '/api'
      );
      var endpoint = new AWS.Endpoint(endpointUrl);
      this.client = new AWS.Connect({ endpoint: endpoint });

      this.unauthorizedFailCounter = 0;
      this.accessDeniedFailCounter = 0;
   };
   AWSClient.prototype = Object.create(ClientBase.prototype);
   AWSClient.prototype.constructor = AWSClient;

   AWSClient.prototype._callImpl = function (method, params, callbacks) {
      var self = this;
      var log = connect.getLog();

      if (!connect.contains(this.client, method)) {
         var message = connect.sprintf('No such method exists on AWS client: %s', method);
         callbacks.failure(new connect.ValueError(message), { message: message });

      } else {
         params = this._translateParams(method, params);

         // only relatedContactId or previousContactId can exist
         if (params && params.relatedContactId && params.relatedContactId !== null) {
            if (params.previousContactId) {
               delete params.previousContactId;
            }
         }

         log.trace("AWSClient: --> Calling operation '%s'", method)
            .sendInternalLogToServer();

         this.client[method](params)
            .on('build', function (request) {
               request.httpRequest.headers['X-Amz-Bearer'] = self.authToken;
            })
            .send(function (err, data) {
               try {
                  if (err) {
                     if (err.code === connect.CTIExceptions.UNAUTHORIZED_EXCEPTION || err.statusCode === 401) {
                        self._retryMethod(method, callbacks, err, data, connect.RetryableErrors.UNAUTHORIZED);
                     } else if (err.code === connect.CTIExceptions.ACCESS_DENIED_EXCEPTION || err.statusCode === 403) {
                        self._retryMethod(method, callbacks, err, data, connect.RetryableErrors.ACCESS_DENIED);
                     } else {
                        self.unauthorizedFailCounter = 0;
                        self.accessDeniedFailCounter = 0;
                        callbacks.failure(self._formatCallError(self._addStatusCodeToError(err)), data);
                     }
                     log.trace("AWSClient: <-- Operation '%s' failed: %s", method, JSON.stringify(err)).sendInternalLogToServer();
                  } else {
                     let dataAttribute = {};
                     log.trace("AWSClient: <-- Operation '%s' succeeded.", method).withObject(data).sendInternalLogToServer();
                     self.unauthorizedFailCounter = 0;
                     self.accessDeniedFailCounter = 0;
                     if (this.httpResponse && this.httpResponse.hasOwnProperty('body')) {
                        dataAttribute.contentLength = this.httpResponse.body.length;
                     }
                     callbacks.success(data, dataAttribute);
                  }
               } catch (e) {
                  connect.getLog().error("Failed to handle AWS API request for method %s", method)
                     .withException(e).sendInternalLogToServer();
               }
            });
      }
   };

   AWSClient.prototype._isRetryableMethod = function (method) {
      return connect.RetryableClientMethodsList.includes(method);
   }

   AWSClient.prototype._retryMethod = function (method, callbacks, err, data, retryableError) {
      var self = this;
      var log = connect.getLog();
      const formatRetryError = (err) => self._formatCallError(self._addStatusCodeToError(err));
      let retryParams = {
         maxCount: connect.core.MAX_UNAUTHORIZED_RETRY_COUNT,
         failCounter: self.unauthorizedFailCounter,
         increaseCounter: () => self.unauthorizedFailCounter += 1,
         resetCounter: () => self.unauthorizedFailCounter = 0,
         errorMessage: 'unauthorized',
         exhaustedRetries: self.unauthorizedFailCounter >= connect.core.MAX_UNAUTHORIZED_RETRY_COUNT,
         retryCallback: (err, data) => callbacks.failure(formatRetryError(err), data),
         defaultCallback: (err, data) => callbacks.authFailure(formatRetryError(err), data),
      };
      switch (retryableError) {
         case connect.RetryableErrors.UNAUTHORIZED:
            break;
         case connect.RetryableErrors.ACCESS_DENIED:
            retryParams = {
               ...retryParams,
               maxCount: connect.core.MAX_ACCESS_DENIED_RETRY_COUNT,
               failCounter: self.accessDeniedFailCounter,
               increaseCounter: () => self.accessDeniedFailCounter += 1,
               resetCounter: () => self.accessDeniedFailCounter = 0,
               errorMessage: 'access denied',
               exhaustedRetries: self.accessDeniedFailCounter >= connect.core.MAX_ACCESS_DENIED_RETRY_COUNT,
               defaultCallback: (err, data) => callbacks.accessDenied(formatRetryError(err), data),
            };
            break;
      }

      let errWithRetry = {
         ...err,
         retryStatus: connect.RetryStatus.NONE,
      };
      if (self._isRetryableMethod(method)) {
         if (retryParams.exhaustedRetries) {
            log.trace(`AWSClient: <-- Operation ${method} exhausted max ${retryParams.maxCount} number of retries for ${retryParams.errorMessage} error`)
               .sendInternalLogToServer();

            retryParams.resetCounter();

            errWithRetry = {
               ...errWithRetry,
               retryStatus: connect.RetryStatus.EXHAUSTED,
            };
         } else {
            log.trace(`AWSClient: <-- Operation ${method} failed with ${retryParams.errorMessage} error. Retrying call for a ${retryParams.failCounter + 1} time`)
               .sendInternalLogToServer();

            retryParams.increaseCounter();

            errWithRetry = {
               ...errWithRetry,
               retryStatus: connect.RetryStatus.RETRYING,
            };
            retryParams.retryCallback(errWithRetry, data);
            return;
         }
      } else {
         log.trace(`AWSClient: <-- Operation ${method} failed: ${JSON.stringify(err)}`).sendInternalLogToServer();
      }

      retryParams.defaultCallback(errWithRetry, data);
      return;
   }

   // Can't pass err directly to postMessage
   // postMessage() tries to clone the err object and failed.
   // Refer to https://github.com/goatslacker/alt-devtool/issues/5
   AWSClient.prototype._formatCallError = function (err) {
      const error = {
         type: err.code,
         message: err.message,
         stack: [],
         retryStatus: err.retryStatus || connect.RetryStatus.NONE,
         ...(err.statusCode && { statusCode: err.statusCode }),
      };
      if (err.stack) {
         try {
            if (Array.isArray(err.stack)) {
               error.stack = err.stack;
            } else if (typeof err.stack === 'object') {
               error.stack = [JSON.stringify(err.stack)];
            } else if (typeof err.stack === 'string') {
               error.stack = err.stack.split('\n');
            }
         } finally { }
      }

      return error;
   }

   AWSClient.prototype._addStatusCodeToError = function (err) {
      if (err.statusCode) return err;

      const error = { ...err };

      if (!err.code) {
         error.statusCode = 400;
      } else {

         // TODO: add more here
         switch (error.code) {
            case connect.CTIExceptions.UNAUTHORIZED_EXCEPTION:
               error.statusCode = 401;
               break;
            case connect.CTIExceptions.ACCESS_DENIED_EXCEPTION:
               error.statusCode = 403
               break;
         }
      }

      return error;
   }

   AWSClient.prototype._requiresAuthenticationParam = function (method) {
      return method !== connect.ClientMethods.COMPLETE_CONTACT &&
         method !== connect.ClientMethods.CLEAR_CONTACT &&
         method !== connect.ClientMethods.REJECT_CONTACT &&
         method !== connect.ClientMethods.CREATE_TASK_CONTACT &&
         method !== connect.ClientMethods.UPDATE_MONITOR_PARTICIPANT_STATE &&
         method !== connect.ClientMethods.PAUSE_CONTACT &&
         method !== connect.ClientMethods.RESUME_CONTACT &&
         method !== connect.ClientMethods.ADD_NEW_CONNECTION &&
         method !== connect.ClientMethods.TRANSFER_CONTACT;
   };

   AWSClient.prototype._translateParams = function (method, params) {
      switch (method) {
         case connect.ClientMethods.UPDATE_AGENT_CONFIGURATION:
            params.configuration = this._translateAgentConfiguration(params.configuration);
            break;

         case connect.ClientMethods.SEND_SOFTPHONE_CALL_METRICS:
            params.softphoneStreamStatistics = this._translateSoftphoneStreamStatistics(
               params.softphoneStreamStatistics);
            break;

         case connect.ClientMethods.SEND_SOFTPHONE_CALL_REPORT:
            params.report = this._translateSoftphoneCallReport(params.report);
            break;

         default:
            break;
      }

      if (this._requiresAuthenticationParam(method)) {
         params.authentication = {
            authToken: this.authToken
         };
      }

      return params;
   };

   AWSClient.prototype._translateAgentConfiguration = function (config) {
      return {
         name: config.name,
         softphoneEnabled: config.softphoneEnabled,
         softphoneAutoAccept: config.softphoneAutoAccept,
         extension: config.extension,
         routingProfile: this._translateRoutingProfile(config.routingProfile),
         agentPreferences: config.agentPreferences,
         voiceEnhancementMode: config.voiceEnhancementMode
      };
   };

   AWSClient.prototype._translateRoutingProfile = function (profile) {
      return {
         name: profile.name,
         routingProfileARN: profile.routingProfileARN,
         defaultOutboundQueue: this._translateQueue(profile.defaultOutboundQueue)
      };
   };

   AWSClient.prototype._translateQueue = function (queue) {
      return {
         queueARN: queue.queueARN,
         name: queue.name
      };
   };

   AWSClient.prototype._translateSoftphoneStreamStatistics = function (stats) {
      stats.forEach(function (stat) {
         if ('packetsCount' in stat) {
            stat.packetCount = stat.packetsCount;
            delete stat.packetsCount;
         }
      });

      return stats;
   };

   AWSClient.prototype._translateSoftphoneCallReport = function (report) {
      if ('handshakingTimeMillis' in report) {
         report.handshakeTimeMillis = report.handshakingTimeMillis;
         delete report.handshakingTimeMillis;
      }

      if ('preTalkingTimeMillis' in report) {
         report.preTalkTimeMillis = report.preTalkingTimeMillis;
         delete report.preTalkingTimeMillis;
      }

      if ('handshakingFailure' in report) {
         report.handshakeFailure = report.handshakingFailure;
         delete report.handshakingFailure;
      }

      if ('talkingTimeMillis' in report) {
         report.talkTimeMillis = report.talkingTimeMillis;
         delete report.talkingTimeMillis;
      }

      report.softphoneStreamStatistics = this._translateSoftphoneStreamStatistics(
         report.softphoneStreamStatistics);

      return report;
   };


   connect.ClientBase = ClientBase;
   connect.NullClient = NullClient;
   connect.UpstreamConduitClient = UpstreamConduitClient;
   connect.ApiProxyClient = ApiProxyClient;
   connect.UpstreamConduitMasterClient = UpstreamConduitMasterClient;
   connect.AWSClient = AWSClient;
})();
