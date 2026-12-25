import { dist, lerp } from '../core/utils.js';

/* =========================================================================
 * 2. DOOR (Animated Swinging Wooden Doorway)
 * ========================================================================= */
export class Door {
  constructor(cfg) {
    this.roomId = cfg.roomId;
    this.x = cfg.x;
    this.y = cfg.y;
    this.orientation = cfg.orientation;
    this.swingDir = cfg.swingDir;
    this.corridorPoint = cfg.corridorPoint;
    this.insidePoint = cfg.insidePoint;
    this.openingSize = 68;

    if (this.orientation === 'vertical') {
      this.hingeX = this.x;
      this.hingeY = this.y - this.openingSize / 2;
      this.closedAngle = Math.PI / 2;
    } else {
      this.hingeX = this.x - this.openingSize / 2;
      this.hingeY = this.y;
      this.closedAngle = 0;
    }

    this.angle = this.closedAngle;
    this.isOpen = false;
  }

  update(dt, actors, audio) {
    const someoneNear = actors.some(a => dist(a, this) < 62);
    if (someoneNear && !this.isOpen) {
      this.isOpen = true;
      if (audio) audio.playDoorCreak();
    } else if (!someoneNear && this.isOpen) {
      this.isOpen = false;
    }

    const targetAngle = this.isOpen
      ? this.closedAngle + this.swingDir * Math.PI * 0.48
      : this.closedAngle;
    this.angle = lerp(this.angle, targetAngle, Math.min(1, dt * 10));
  }
}
