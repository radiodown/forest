import { ImageBitmapLoader, Texture, TextureLoader } from 'three'

// Decode photographs off the main thread. As plain images they are decoded
// during the upload, which holds up the first frames of a view.
class BitmapTextureLoader {
  bitmaps = new ImageBitmapLoader()
  load(url,ready) {
    this.bitmaps.load(url,image=>{
      const texture = new Texture(image)
      texture.needsUpdate = true
      // The graphics card has its own copy after the first use.
      texture.onUpdate = ()=>{
        image.close()
        texture.onUpdate = null
      }
      ready(texture)
    })
  }
}

export const photoLoader = () =>
  typeof createImageBitmap==='undefined' ? new TextureLoader() : new BitmapTextureLoader()
