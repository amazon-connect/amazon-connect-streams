describe('Logger', () => {
    describe('LogEntry.withException()', () => {
        it('extracts type, message, and stack when called with object inheriting from Error', () => {
            const message = "my syntax error";
            const err = SyntaxError(message);
            const loggedException = connect.getLog().error("Error encountered").withException(err).exception;
            expect(loggedException.type).toBe("SyntaxError");
            expect(loggedException.message).toBe(message);
            expect(loggedException.stack).toEqual(err.stack.split('\n'));
        });
        it('extracts type, message, and stack when called with object error returned by AWS client', () => {
            const err = { code: "TestError", message: "error message" };
            const loggedException = connect.getLog().error("Error encountered").withException(err).exception;
            expect(loggedException.type).toBe(err.code);
            expect(loggedException.message).toBe(err.message);
            expect(loggedException.stack).toEqual([]);
        });
        it('determines type using Object.prototype.toString() if called with unrecognized object', () => {
            const err = "error message";
            const loggedException = connect.getLog().error("Error encountered").withException(err).exception;
            expect(loggedException.type).toBe("[object String]");
            // A string input has no .message, so the LoggedException copies undefined.
            expect(loggedException.message).toBeUndefined();
            expect(loggedException.stack).toEqual([]);
        });
    });

    describe('Exceptions in logger class should not be thrown', () => {
        let originalLogLevel;

        beforeEach(() => {
            originalLogLevel = connect.getLog()._logLevel;
        });

        afterEach(() => {
            connect.getLog()._logLevel = originalLogLevel;
        });

        it('swallows the setLogLevel error on the wrapped singleton (leaving the level unchanged)', () => {
            const logger = connect.getLog();
            logger.setLogLevel("invalid log level");
            expect(logger._logLevel).toBe(30);
        })
    });

    describe('Logger.withObject()', () => {
        it('Log should not contain websocket auth token', () => {
            const obj =  {
                "webSocketTransport": {
                    "url": "wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?AuthToken=QVFJREFIa==",
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                }
            };
            const expectedObj = [{
                "webSocketTransport": {
                    "url": "wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?[redacted]",
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                }
            }];
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
        it.each([
            ['customerid'],
            ['speakerid'],
            ['customerspeakerid'],
            ['presignedurl'],
        ])('log should redact %s', (field) => {
            const obj = { [field]: 'sensitive-value' };
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual([{ [field]: '[redacted]' }]);
        });
        it('log should redact presigned URL, nested', () => {
            const obj = {
                "agentDiscoveryTransport": {
                    "presignedUrl": "https://presignedurl"
                }
            };
            const expectedObj = [{
                "agentDiscoveryTransport": {
                    "presignedUrl": "[redacted]"
                }
            }];
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
        it('log should redact these fields inside an array of objects', () => {
            const obj = { "speakers": [{ "speakerId": "a" }, { "customerSpeakerId": "b", "DomainId": "d" }] };
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual([{ "speakers": [{ "speakerId": "[redacted]" }, { "customerSpeakerId": "[redacted]", "DomainId": "d" }] }]);
        });
        describe('ringtoneUrl', () => {
            const path = 'https://example-bucket.s3.us-west-2.amazonaws.com/ringtones/ring.mp3';
            const presigned = `${path}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Security-Token=FAKESECURITYTOKEN&X-Amz-Signature=FAKESIGNATURE`;
            const log = (obj) => connect.getLog().info('ringtone params').withObject(obj);

            it('drops the query string of a presigned ringtoneUrl at any depth and in any key case', () => {
                const obj = {
                    softphone: { ringtoneUrl: presigned },
                    ringtone: { voice: { RingtoneUrl: presigned }, queue_callback: { RINGTONEURL: presigned } },
                    list: [{ ringtoneUrl: presigned }],
                };
                expect(log(obj).objects).toEqual([{
                    softphone: { ringtoneUrl: path },
                    ringtone: { voice: { RingtoneUrl: path }, queue_callback: { RINGTONEURL: path } },
                    list: [{ ringtoneUrl: path }],
                }]);
                expect(obj.softphone.ringtoneUrl).toBe(presigned);
            });
            it('drops a fragment and keeps a ringtoneUrl that has neither query nor fragment', () => {
                expect(log({ a: { ringtoneUrl: `${path}#FAKEFRAGMENT` }, b: { ringtoneUrl: './ringtone.mp3' } }).objects)
                    .toEqual([{ a: { ringtoneUrl: path }, b: { ringtoneUrl: './ringtone.mp3' } }]);
            });
            it('strips a ringtoneUrl given as an array or a String object and leaves null and undefined', () => {
                // eslint-disable-next-line no-new-wrappers
                const obj = { a: { ringtoneUrl: [presigned] }, b: { ringtoneUrl: new String(presigned) }, c: { ringtoneUrl: null }, d: { ringtoneUrl: undefined } };
                const [logged] = log(obj).objects;
                expect(logged.a.ringtoneUrl).toBe(path);
                expect(logged.b.ringtoneUrl).toBe(path);
                expect(logged.c.ringtoneUrl).toBeNull();
                expect(logged.d.ringtoneUrl).toBeUndefined();
            });
            it('strips a String object that survives a structured clone, as in a browser', () => {
                // jsdom has no structuredClone, so deepcopy falls back to JSON and turns a String object into a string.
                const v8 = require('v8');
                window.structuredClone = (value) => v8.deserialize(v8.serialize(value));
                try {
                    // eslint-disable-next-line no-new-wrappers
                    const [logged] = log({ softphone: { ringtoneUrl: new String(presigned) } }).objects;
                    expect(logged.softphone.ringtoneUrl).toBe(path);
                } finally {
                    delete window.structuredClone;
                }
            });
            it('logs a placeholder instead of throwing when ringtoneUrl cannot be made a string', () => {
                const [logged] = log({ softphone: { ringtoneUrl: { toString: 1, valueOf: 1 } } }).objects;
                expect(logged.softphone.ringtoneUrl).toBe('[unloggable ringtoneUrl]');
            });
            it('leaves an entry this build already redacted unchanged when the server sink redacts it again', () => {
                const logger = connect.getLog();
                const entry = logger.error('Phone number +15555555555 for mary.lou@example.com')
                    .withObject({
                        error: { name: 'TimeoutError' },
                        name: 'Mary Lou',
                        callConfigJson: '{"credential":"FAKECREDENTIAL"}',
                        attributes: { key: 'value' },
                        state: { name: 'Available' },
                        text: 'AuthToken FAKETOKEN',
                        url: 'https://example.com/path?AuthToken=FAKETOKEN',
                        softphone: { ringtoneUrl: presigned },
                    })
                    .withException(new Error('boom'));
                const redactedOnce = JSON.parse(JSON.stringify(entry));
                logger._serverBoundInternalLogs = [];

                logger.sendInternalLogEntryToServer(connect.LogEntry.fromObject(JSON.parse(JSON.stringify(entry))));

                const [sent] = logger._serverBoundInternalLogs;
                expect(sent.text).toEqual(redactedOnce.text);
                expect(sent.objects).toEqual(redactedOnce.objects);
                expect(sent.exception).toEqual(redactedOnce.exception);
                expect(sent.objects[0].softphone.ringtoneUrl).toBe(path);
            });
            it('drops the query string from an entry added from another context', () => {
                const logger = connect.getLog();
                logger.addLogEntry({ component: 'ccp', level: 'INFO', text: 'forwarded', time: new Date(), objects: [{ softphone: { ringtoneUrl: presigned } }] }, false);
                const entry = logger._logs[logger._logs.length - 1];
                expect(entry.objects).toEqual([{ softphone: { ringtoneUrl: path } }]);
            });
        });
        it('log should leave non-string values of these fields unchanged', () => {
            const obj = { "customerId": 123, "speakerId": null };
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual([{ "customerId": 123, "speakerId": null }]);
        });
        it('Log should redact VoiceID customerId, CustomerId, SpeakerId, and CustomerSpeakerId values regardless of case', () => {
            const obj = {
                "customerId":"69b39df2-a06a-4f66-a9a9-ad699004d245",
                "CustomerId":"52d67abc-9aa8-4276-9de0-8dbe48220a1c",
                "SpeakerId":"1c58b4c5-6dff-4182-9eab-479aa2e78a3c",
                "CustomerSpeakerId":"89376e97-9370-481f-ba55-afdca7854c09",
                "DomainId":"XKkbTGuCuCnYgOD1iPHzPv"
            };
            const expectedObj = [{
                "customerId":"[redacted]",
                "CustomerId":"[redacted]",
                "SpeakerId":"[redacted]",
                "CustomerSpeakerId":"[redacted]",
                "DomainId":"XKkbTGuCuCnYgOD1iPHzPv"
            }];
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
        it('Log should not break if the value of url or text is not a string', () => {
            const obj =  {
                "webSocketTransport": {
                    "url": {
                        "text": "wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?AuthToken=QVFJREFIa==",
                        "url":[]
                    },
                    "text":545,
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                }
            };
            const expectedObj = [{
                "webSocketTransport": {
                    "url": {
                        "text":"wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?[redacted]",
                        "url":[]
                    },
                    "text":545,
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                }
            }];
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
        it('Log should be redacting sensitive information', () => {
            const obj =  {
                "webSocketTransport": {
                    "url": {
                        "text":"wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?[redacted]",
                        "url":[]
                    },
                    "text":545,
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                },
                "authToken": "testing_token=AFSDFAa==",
                "presignedurl": "https://test.xyz",
                "contacts": [ {
                    "phonenumber": "1234567890",
                    "attributes": {
                        "test": "test123"
                    },
                    "randomContactProperty": "should not be retracted",
                    "quickConnectName": "HideMe!",
                    "internalIp": "123.0.1.1",
                    "connections": [
                        {
                            "softphoneMediaInfo": {
                                "callConfigJson": "{\"signalingEndpoint\":\"wss://abc.bcd.cde.amazonaws.com/LilyRTC\",\"iceServers\":[{\"urls\":[\"turn:abc.cde.com.:3478?transport=udp\"],\"username\":\"abc:cde-efg-gef-ert-wer\",\"credential\":\"3hide+Me4+please=\",\"sessionToken\":\"{\\\"internalIp\\\":\\\"10.0.0.0\\\"}\"}],\"protocol\":\"LilyRTC/1.0/WSS\",\"useWebSocketProvider\":true}"
                            }
                        }]
                }]
            };
            const expectedObj = [{
                "webSocketTransport": {
                    "url": {
                        "text":"wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?[redacted]",
                        "url":[]
                    },
                    "text":545,
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                },
                "authToken": "[redacted]",
                "presignedurl": "[redacted]",
                "contacts": [ {
                    "phonenumber": "[redacted]",
                    "attributes": "[redacted]",
                    "connections": [
                        {
                            "softphoneMediaInfo": {
                                "callConfigJson": "{\"signalingEndpoint\":\"wss://abc.bcd.cde.amazonaws.com/LilyRTC\",\"iceServers\":[{\"urls\":[\"turn:abc.cde.com.:3478?transport=udp\"],\"username\":\"abc:cde-efg-gef-ert-wer\",\"credential\":\"[redacted]\",\"sessionToken\":\"{\\\"internalIp\\\":\\\"10.0.0.0\\\"}\"}],\"protocol\":\"LilyRTC/1.0/WSS\",\"useWebSocketProvider\":true}"
                            }
                        }
                    ],
                    "randomContactProperty": "should not be retracted",
                    "quickConnectName": "[redacted]",
                    "internalIp": "[redacted]"
                }]
            }];
            const loggedObject = connect.getLog().trace("Testing logging string").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
        it('Log should keep the error class name so SDK request failures can be triaged', () => {
            // Shape taken from a real "Error processing request handler" entry: the
            // name was the only field lost, while message and stack survived - and
            // the stack already spells out the class, so nothing was protected.
            const obj = {
                "error": {
                    "name": "TimeoutError",
                    "message": "timeout",
                    "stack": "Error: timeout\n    at new nn (https://host/shared-worker/connect-engine.js:1:986205)"
                },
                "command": "get-agent-connection-snapshot",
                "namespace": "aws.connect.agent-snapshot",
                "requestId": "833e0058-83b4-400e-a245-bc5c22a8d313"
            };
            const expectedObj = [{
                "error": {
                    "name": "TimeoutError",
                    "message": "timeout",
                    "stack": "Error: timeout\n    at new nn (https://host/shared-worker/connect-engine.js:1:986205)"
                },
                "command": "get-agent-connection-snapshot",
                "namespace": "aws.connect.agent-snapshot",
                "requestId": "833e0058-83b4-400e-a245-bc5c22a8d313"
            }];
            const loggedObject = connect.getLog().trace("Error processing request handler").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });

        it('Log should still redact name everywhere other than on an error', () => {
            // Regression guard: the exception above is scoped to an "error" parent
            // and must not widen. configuration.name is the agent's own name.
            const obj = {
                "configuration": { "name": "Agent Smith", "softphoneEnabled": true },
                "endpoint": { "type": "phone_number", "name": "Jane Doe" },
                "contacts": [{ "contactId": "c-1", "name": "Refund request" }],
                "queue": { "name": "VIP Support Queue", "queueId": "q-1" },
                "name": "top level name"
            };
            const expectedObj = [{
                "configuration": { "name": "[redacted]", "softphoneEnabled": true },
                "endpoint": { "type": "phone_number", "name": "[redacted]" },
                "contacts": [{ "contactId": "c-1", "name": "[redacted]" }],
                "queue": { "name": "[redacted]", "queueId": "q-1" },
                "name": "[redacted]"
            }];
            const loggedObject = connect.getLog().trace("Testing name is still redacted elsewhere").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });

        it('Log should still redact the other sensitive fields on an error object', () => {
            // Only "name" is exempted; anything else sensitive on an error is not.
            const obj = {
                "error": { "name": "ConnectError", "phoneNumber": "+15551230123", "value": "secret" }
            };
            const expectedObj = [{
                "error": { "name": "ConnectError", "phoneNumber": "[redacted]", "value": "[redacted]" }
            }];
            const loggedObject = connect.getLog().trace("Testing other error fields still redacted").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });

        it('Log should redact all fields in redactedFields array', () => {
            const obj = {
                "quickConnectName": "SensitiveQuickConnect",
                "token": "secret-token-123",
                "login": "admin@example.com",
                "credential": "my-secret-credential",
                "internalIp": "192.168.1.100",
                "authToken": "Bearer abc123xyz",
                "phoneNumber": "+1-555-0123",
                "firstName": "John",
                "lastName": "Doe",
                "emailAddress": "john.doe@example.com",
                "address": "123 Main Street",
                "displayName": "John Doe Display",
                "agentName": "Agent Smith",
                "description": "Sensitive description text",
                "name": "Contact Name",
                "value": "Important Value",
                "summary": "Case summary details",
                "connectionAuthenticationToken": "conn-auth-token-xyz",
                "queue": {
                    "name": "VIP Support Queue",
                    "queueId": "queue-123"
                },
                "nonSensitiveField": "This should not be redacted"
            };
            const expectedObj = [{
                "quickConnectName": "[redacted]",
                "token": "[redacted]",
                "login": "[redacted]",
                "credential": "[redacted]",
                "internalIp": "[redacted]",
                "authToken": "[redacted]",
                "phoneNumber": "[redacted]",
                "firstName": "[redacted]",
                "lastName": "[redacted]",
                "emailAddress": "[redacted]",
                "address": "[redacted]",
                "displayName": "[redacted]",
                "agentName": "[redacted]",
                "description": "[redacted]",
                "name": "[redacted]",
                "value": "[redacted]",
                "summary": "[redacted]",
                "connectionAuthenticationToken": "conn-auth-token-xyz",
                "queue": {
                    "name": "[redacted]",
                    "queueId": "queue-123"
                },
                "nonSensitiveField": "This should not be redacted"
            }];
            const loggedObject = connect.getLog().trace("Testing all redacted fields").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });

        it('Log should now contain the agentName in the snapshot object', () => {
            const obj =  {
                "connectionId": "b46091ad-6f1b-490b-a58f-1a18943f2191",
                "state": {
                  "type": "connected",
                  "timestamp": "2024-10-22T17:23:30.600Z"
                },
                "type": "outbound",
                "initial": false,
                "chatMediaInfo": {
                  "chatAutoAccept": false,
                  "connectionData": null,
                  "customerName": null,
                  "agentName": "TestAgent"
                },
                "mute": null,
                "forcedMute": null,
                "quickConnectName": "[redacted]",
                "monitorStatus": null
            };
            const expectedObj = [{
                "connectionId": "b46091ad-6f1b-490b-a58f-1a18943f2191",
                "state": {
                  "type": "connected",
                  "timestamp": "2024-10-22T17:23:30.600Z"
                },
                "type": "outbound",
                "initial": false,
                "chatMediaInfo": {
                  "chatAutoAccept": false,
                  "connectionData": null,
                  "customerName": null,
                  "agentName": "[redacted]"
                },
                "mute": null,
                "forcedMute": null,
                "quickConnectName": "[redacted]",
                "monitorStatus": null
            }];
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
        it('Log should handle contact data included as reference in agent snapshot (task template)', () => {
            const obj = {
                "agentResourceId": "abc123-def456-ghi789",
                "instanceId": "instance-12345",
                "accountId": "123456789",
                "timestamp": 1234567890123,
                "component": "ccp",
                "level": "INFO",
                "text": "Contact event with email user@example.com",
                "objects": [{
                    "event": "ContactDestroyed",
                    "data": {
                        "contactId": "contact-abc123",
                        "contactData": {
                            "contactId": "contact-abc123",
                            "type": "task",
                            "queue": {
                                "queueARN": "arn:aws:connect:us-east-1:123456789:instance/inst-123/queue/queue-456",
                                "name": "Customer Support Queue",
                                "queueId": "queue-456"
                            },
                            "name": "Support Task",
                            "description": "Customer needs help with account issue",
                            "references": {
                                "Account Number": {
                                    "value": "ACC-123456",
                                    "type": "STRING"
                                },
                                "Agent Name": {
                                    "value": "Jane Doe",
                                    "type": "STRING"
                                },
                                "Summary": {
                                    "value": "Customer called about billing issue",
                                    "type": "STRING"
                                }
                            }
                        }
                    }
                }]
            };

            const expectedObj = [{
                "agentResourceId": "abc123-def456-ghi789",
                "instanceId": "instance-12345",
                "accountId": "123456789",
                "timestamp": 1234567890123,
                "component": "ccp",
                "level": "INFO",
                "text": "Contact event with email email address [redacted]",
                "objects": [{
                    "event": "ContactDestroyed",
                    "data": {
                        "contactId": "contact-abc123",
                        "contactData": {
                            "contactId": "contact-abc123",
                            "type": "task",
                            "queue": {
                                "queueARN": "arn:aws:connect:us-east-1:123456789:instance/inst-123/queue/queue-456",
                                "name": "[redacted]",
                                "queueId": "queue-456"
                            },
                            "name": "[redacted]",
                            "description": "[redacted]",
                            "references": {
                                "Account Number": {
                                    "value": "[redacted]",
                                    "type": "STRING"
                                },
                                "Agent Name": {
                                    "value": "[redacted]",
                                    "type": "STRING"
                                },
                                "Summary": {
                                    "value": "[redacted]",
                                    "type": "STRING"
                                }
                            }
                        }
                    }
                }]
            }];

            const loggedObject = connect.getLog().trace("Testing comprehensive contact data redaction").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });

        it('Log should NOT redact agent state name but should redact other name fields', () => {
            const obj = {
                "snapshot": {
                        "state": {
                            "agentStateARN": "arn:aws:connect:us-east-1:111111111:instance/abc123-def456-ghi789/agent-state/abc123-def456-ghi789",
                            "type": "offline",
                            "name": "Offline",  // This should NOT be redacted
                            "startTimestamp": "2025-08-06T22:30:29.802Z"
                        },
                        "agentAvailabilityState": {
                            "state": "Offline",
                            "timeStamp": "2025-08-06T22:30:29.364Z"
                        },
                        "contacts": [{
                            "contactId": "contact-123",
                            "queue": {
                                "name": "Support Queue",  // This SHOULD be redacted
                                "queueId": "queue-456"
                            },
                            "name": "Customer Contact",  // This SHOULD be redacted
                            "agentName": "John Doe"  // This SHOULD be redacted
                        }],
                        "snapshotTimestamp": "2025-08-06T23:58:58.802Z"
                },
            }

            const expectedObj = [{
                "snapshot": {
                    "state": {
                        "agentStateARN": "arn:aws:connect:us-east-1:111111111:instance/abc123-def456-ghi789/agent-state/abc123-def456-ghi789",
                        "type": "offline",
                        "name": "Offline",  // NOT redacted - agent state name preserved
                        "startTimestamp": "2025-08-06T22:30:29.802Z"
                    },
                    "agentAvailabilityState": {
                        "state": "Offline",
                        "timeStamp": "2025-08-06T22:30:29.364Z"
                    },
                    "contacts": [{
                        "contactId": "contact-123",
                        "queue": {
                            "name": "[redacted]",  // Redacted - queue name
                            "queueId": "queue-456"
                        },
                        "name": "[redacted]",  // Redacted - contact name
                        "agentName": "[redacted]"  // Redacted - agent name
                    }],
                    "snapshotTimestamp": "2025-08-06T23:58:58.802Z"
                },
            }];


            const loggedObject = connect.getLog().trace("Testing agent state name preservation").withObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
    });

    describe('Logger.withObject() recursion safety', () => {
        it('does not blow the call stack when the logged object has a circular reference (#1096)', () => {
            const obj = { name: "SensitiveName", nested: {} };
            obj.nested.self = obj; // cycle: obj -> nested -> obj
            // deepcopy relies on a cycle-safe structuredClone in the browser; jsdom
            // lacks one, so stub it to identity to isolate the redaction pass (the
            // layer whose unbounded recursion is the subject of #1096).
            const deepcopySpy = jest.spyOn(connect, 'deepcopy').mockImplementation((x) => x);
            try {
                // Must not throw RangeError: Maximum call stack size exceeded.
                const loggedObject = connect.getLog().trace("Testing circular reference").withObject(obj);
                // Redaction still applied to the reachable fields...
                expect(loggedObject.objects[0].name).toBe("[redacted]");
                // ...and the cycle is preserved as an object rather than followed forever.
                expect(typeof loggedObject.objects[0].nested.self).toBe("object");
            } finally {
                deepcopySpy.mockRestore();
            }
        });

        it('does not blow the call stack on a pathologically deep object (#1096)', () => {
            let root = {};
            let cursor = root;
            for (let i = 0; i < 5000; i++) {
                cursor.child = {};
                cursor = cursor.child;
            }
            // Stub deepcopy to identity so the deep object reaches redactSensitiveInfo
            // directly. This isolates the depth cap under test: deepcopy runs first in
            // withObject and its own structuredClone/JSON clone can itself overflow the
            // stack on a deep object (environment-dependent), which would mask — and is
            // not — the guard being verified here (#1096).
            const deepcopySpy = jest.spyOn(connect, 'deepcopy').mockImplementation((x) => x);
            try {
                // Must not throw; the redaction depth cap truncates the deep branch.
                expect(() =>
                    connect.getLog().trace("Testing deep object").withObject(root)
                ).not.toThrow();
            } finally {
                deepcopySpy.mockRestore();
            }
        });
    });

    describe('Logger.withCrossOriginEventObject()', () => {
        it('Log should be empty as none of these are the right fields.', () => {
            const obj =  {
                "webSocketTransport": {
                    "url": "wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?AuthToken=QVFJREFIa==",
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                }
            };
            const expectedObj = [{
                "webSocketTransport": {
                    "url": "wss://15isv8flsl.execute-api.us-west-2.amazonaws.com/gamma/?[redacted]",
                    "transportLifeTimeInSeconds": 3869,
                    "expiry": "2021-03-09T20:03:34.625Z"
                }
            }];
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withCrossOriginEventObject(obj);
            expect(loggedObject.objects).not.toEqual(expectedObj);
            expect(loggedObject.objects).toEqual([{}]);
        });
        it('Log should not break if the value of url or text is not a string', () => {
            const obj =  {
                "bubbles": true
            };
            const expectedObj = [{
                "bubbles": true
            }];
            const loggedObject = connect.getLog().trace("AWSClient: <-- Operation '%s' succeeded.").withCrossOriginEventObject(obj);
            expect(loggedObject.objects).toEqual(expectedObj);
        });
    });

     describe('Logger Default Levels', () => {
        it('should initialize with default log level INFO (30)', () => {
            const logger = new connect.Logger();
            expect(logger._logLevel).toBe(30);
        });

        it('should initialize with default echo level WARN (50) (#1094)', () => {
            const logger = new connect.Logger();
            expect(logger._echoLevel).toBe(50);
        });
    });

    describe('LogEntry fields', () => {
        let agentResourceId = "id";
        let originalLogLevel;
        let originalEchoLevel;
        let originalAgentInitialized;
        let originalTabId;

        beforeEach(() => {
            originalAgentInitialized = connect.agent.initialized;
            connect.agent.initialized = true;
            // Set tabId + a truthy context predicate explicitly so the LogEntry gets a
            // tabId + contextLayer without depending on cross-suite state.
            originalTabId = connect.core ? connect.core.tabId : undefined;
            if (connect.core) {
                connect.core.tabId = 'tabId';
            }
            jest.spyOn(connect, 'isCCP').mockReturnValue(true);
            originalLogLevel = connect.getLog()._logLevel;
            originalEchoLevel = connect.getLog()._echoLevel;
        });

        afterEach(() => {
            connect.agent.initialized = originalAgentInitialized;
            if (connect.core) {
                connect.core.tabId = originalTabId;
            }
            connect.getLog()._logLevel = originalLogLevel;
            connect.getLog()._echoLevel = originalEchoLevel;
        });
        it("provides the correct agentResourceId", () => {
            let log = connect.getLog().info("hi");
            expect(log.getAgentResourceId()).toBe(agentResourceId);
        });

        it("carries the core tabId onto the LogEntry", () => {
            let log = connect.getLog().info("hi");
            expect(log.tabId).toBe('tabId'); // beforeEach sets connect.core.tabId = 'tabId'
        });

        it("resolves contextLayer to CCP when isCCP() is true", () => {
            let log = connect.getLog().info("hi");
            expect(log.contextLayer).toBe('CCP'); // LogContextLayer.CCP; isCCP mocked true in beforeEach
        });


        it("LogEntry should take contextLayer input in fromObject invocation", () => {
            let log = connect.LogEntry.fromObject({
                contextLayer: 'contextLayer',
                level: null,
                text: "text",
                loggerId: "loggerId",
                exception: null,
                objects: {}
            })
            expect(log.contextLayer).toBe('contextLayer');
        })

        it("LogEntry tabId should contain 'tabId' when passed in fromObject invocation", () => {
            let log = connect.LogEntry.fromObject({
                tabId: 'tabId',
                level: null,
                text: "text",
                loggerId: "loggerId",
                exception: null,
                objects: {}
            })
            expect(log.tabId).toBe('tabId');
        })

        it("LogEntry tabId should contain null when passed in fromObject invocation", () => {
            let log = connect.LogEntry.fromObject({
                tabId: null,
                level: null,
                text: "text",
                loggerId: "loggerId",
                exception: null,
                objects: {}
            })
            expect(log.tabId).toBeNull();
        })

        it("LogEntry tabId should be null when not passed in fromObject invocation", () => {
            let log = connect.LogEntry.fromObject({
                level: null,
                text: "text",
                loggerId: "loggerId",
                exception: null,
                objects: {}
            })
            expect(log.tabId).toBeNull();
        })

        it("includes the agentResourceId when printed, and the correct log string", () => {
            let spy = jest.spyOn(connect, "sprintf");
            connect.getLog().setEchoLevel("INFO");
            connect.getLog().info("hello");
            // The first three args (timestamp, level, format) are arbitrary strings;
            // agentResourceId + text are exact.
            expect(spy).toHaveBeenCalledWith(
                expect.any(String),
                expect.any(String),
                expect.any(String),
                agentResourceId,
                "hello"
            );
        });
    });
});
