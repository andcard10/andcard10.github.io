// Browser entry for the pinned ElevenLabs client. Bundle from a directory with
// @elevenlabs/client 1.42.0 and esbuild 0.28.2 installed in node_modules.
// esbuild eleven-entry.js --bundle --minify --global-name=ElevenLabsClient --format=iife --outfile=elevenlabs-1.42.0.js
import { setSetupStrategy, createConnection } from '@elevenlabs/client/internal';
import { webSessionSetup } from './node_modules/@elevenlabs/client/dist/platform/web/VoiceSessionSetup.js';
import { MediaDeviceOutput } from './node_modules/@elevenlabs/client/dist/platform/web/output.js';
import { attachConnectionToOutput } from './node_modules/@elevenlabs/client/dist/utils/attachConnectionToOutput.js';
import { attachInputToConnection } from './node_modules/@elevenlabs/client/dist/utils/attachInputToConnection.js';
export { Conversation, stripAudioTags } from '@elevenlabs/client';

// Android verifies a single stream before dialing. Keep it open through playback
// instead of acquiring a second stream and then stopping the first one.
setSetupStrategy(async options => {
  const input = options.checkedInput;
  if (!input) return webSessionSetup(options);
  let connection, output;
  try {
    input.ensureOpen();
    connection = await createConnection(options);
    input.ensureOpen();
    output = await MediaDeviceOutput.create(connection.outputFormat);
    input.ensureOpen();
    input.begin(connection.inputFormat);
    const detachInput = attachInputToConnection(input, connection);
    const detachOutput = attachConnectionToOutput(connection, output);
    return {
      connection, input, output, playbackEventTarget: output,
      async detach() {
        detachInput();
        detachOutput();
      }
    };
  } catch (error) {
    connection?.close();
    await Promise.allSettled([input.close(), output?.close()]);
    throw error;
  }
});
