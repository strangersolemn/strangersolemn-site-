# Plug-ins, for coders

[![The Step Gate on the Rack](../assets/block-studio/plug-ins.jpg)](../assets/block-studio/plug-ins.mp4)

Every instrument and effect in BLOCK STUDIO is a **plug-in**: one small JavaScript module, one file.

* A plug-in can be its own inscription. BLOCK STUDIO loads it by its inscription id, and a track that uses it names it, so it loads again when the track opens.
* BLOCK STUDIO is built on the browser's own **Web Audio API**. No Tone.js, no libraries. Synths that need it run in an AudioWorklet.
* A plug-in describes its knobs, and BLOCK STUDIO draws them on the Rack.

**Want to build one?** Get in touch with Solemn on X: [@strangersolemn](https://x.com/strangersolemn).
