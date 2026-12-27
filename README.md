# CinnamonBurnMyWindows

Window open and close effects for the Cinnamon desktop based on the Gnome extension Burn-my-Windows

![screen shot](CinnamonBurnMyWindows@klangman/screenshot.png)

This is a Cinnamon port of the Gnome extension Burn-my-Windows which can be found here: 

https://github.com/Schneegans/Burn-My-Windows

**Please go to the above link and support their project since this is merely a port of their fine work!**

## Requirements

Cinnamon 6.2 (Mint 22) or better. 

This extension needs the Cinnamon.GLSLEffect class which is only available in Cinnamon 6.2. I had attempted to work around this issue in order to support older versions of Cinnamon but so far I have not been successful.

## Known issues

1. When closing the Steam Client "setting" window the 'close window effect' does not show the windows contents, resulting in the closing effect to show where the window had existed but otherwise has no negative effect.
2. (Fixed via work-around) When running VirtualBox, some actions (like restarting Cinnamon or changing panel hide settings) will show a full screen animation of both the Open and Close effect. I assume this is caused by some weirdness with how VirtualBox was written. The problem can be avoided by using two "Application specific settings" list entries to disable open/close animations for the "VirtualBox" and "VirtualBoxVM" WM_CLASS names (entered under the "Application" entry box). New installs of this extension will have these entries by default, but installs that are upgraded to the latest version my need to manually enter these app rules to avoid the issues.
3. The window shadows are not part of the animation and therefore they suddenly appear or disappear right after or before the animation.

### Effects working in Cinnamon 6.2 (Mint 22) and up:

- Apparition
- Aura Glow  (new)
- Doom
- Energize A
- Energize B
- Fire
- Focus
- Glide
- Glitch
- Hexagon
- Incinerate
- Materialize  (new)
- Mushroom  (new)
- Pixelate
- Pixel Wheel
- Pixel Wipe
- Portal
- RGB Warp  (new)
- Shredder  (new)
- Team Rocket  (new)
- TV Effect
- TV Glitch
- Venetian Blinds  (new)
- Wisps

### Effects working in Cinnamon 6.7.6 (Mint 23) and up:

Before Cinnamon 6.7.6 there was a missing API preventing these effect for working. 6.7.6 is an "unstable" release of Cinnamon, but with Cinnamon 6.8 these effects should be working for everyone:

- Broken Glass
- Matrix
- PaintBrush
- Paper  (new)
- Snap Of Disintegration
- TRex Attack

### Effects using layers (Cinnamon 6.2+)

I added a new "layers" feature to Cinnamon Burn My Windows which gives the effects access to 3 layers (the wallpaper, background windows and the target window). This enables a new type of effect that can manipulate the desktop under a appearing/disappearing window. I added three new effects that utilize this new "layers" feature.

* Aperture Panels
* Morph
* Wormhole

## Installation

I have also committed this extension to cinnamon-spices so you can install it directly from the Cinnamon desktop "Extension" setting application. but if you want the most cutting edge version from this repo you need to manually install using these instructions:

1. Clone the repo (or Download the latest repo by clinking on the green "code" button above then click "Download ZIP")
   
   ```
   git clone https://github.com/klangman/CinnamonBurnMyWindows.git
   ```

2. If you downloaded a ZIP, decompress the zip into a directory of your choice
   
   ```
   unzip ~/Downloads/CinnamonBurnMyWindows-main.zip
   ```

3. Change directory to the cloned repo or the decompressed ZIP file

4. Link the "CinnamonBurnMyWindows@klangman" directory into the "~/.local/share/cinnamon/extensions/" directory
   
   ```
   ln -s $PWD/CinnamonBurnMyWindows@klangman ~/.local/share/cinnamon/extensions/CinnamonBurnMyWindows@klangman
   ```

5. Open the Cinnamon Extensions application (Menu->Preferences->Extensions)

6. Select the "Burn My Windows" entry and then click the "+" button at the bottom of the Extensions window

7. Use the "gears" icon to open the CinnamonBurnMyWindows setting window and setup your preferred behaviour

## Feedback

Feel free to create an issue here on Github to give me feedback or to report any issues you find. 
**Please DO NOT open any issues against the original Gnome project. Open an issue here so I can check if the issue has anything to do with my changes to support Cinnamon**

If you like this extension, please consider making a donation to the author of the original Gnome extension which makes up the vast majority of the code for this Cinnamon extension. Donation links can be found on his Github page:

https://github.com/Schneegans/Burn-My-Windows

If you want to help others find this Cinnamon extension, consider staring it so that more people might learn of it's existence.
Also, the more stars it gets the more encouragement I'll have to continue working on it.
Thanks!
