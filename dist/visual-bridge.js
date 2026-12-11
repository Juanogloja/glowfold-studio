(() => {
  'use strict';
  const keys = new Set(['energia-manos','retrato-angel']);
  const storeName = 'recursos';
  const lifetime = 45 * 60 * 1000;
  let opened;
  function open() {
    if (!opened) {
      opened = new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('Local storage is unavailable.'));
        const request = indexedDB.open('juano-taller-visual', 1);
        request.onupgradeneeded = () => request.result.createObjectStore(storeName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Could not open local storage.'));
        request.onblocked = () => reject(new Error('Local storage is busy in another tab.'));
      }).catch(error => { opened = undefined; throw error; });
    }
    return opened;
  }
  function valid(key) {
    if (!keys.has(key)) throw new TypeError('Unsupported handoff source.');
    return key;
  }
  async function write(action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName,'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error || new Error('Could not save the image.'));
      action(tx.objectStore(storeName));
    });
  }
  async function get(key) {
    valid(key);
    const db = await open();
    const found = await new Promise((resolve, reject) => {
      const request = db.transaction(storeName,'readonly').objectStore(storeName).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!found) return null;
    if (found.until <= Date.now()) {
      await write(registry => registry.delete(key)).catch(() => {});
      return null;
    }
    return found.blob instanceof Blob ? found.blob : null;
  }
  function put(blob,key) {
    valid(key);
    if (!(blob instanceof Blob) || !/^image\/(png|jpeg|webp)$/.test(blob.type) || !blob.size || blob.size > 20 * 1024 * 1024) {
      return Promise.reject(new Error('Use a PNG, JPEG or WebP image under 20 MB.'));
    }
    return write(registry => registry.put({blob,until:Date.now()+lifetime},key));
  }
  function clear(key) { return write(registry => key === undefined ? registry.clear() : registry.delete(valid(key))); }
  Object.defineProperty(window, 'JuanoBridge', { value: Object.freeze({ get, put, clear }), enumerable: false });
})();
