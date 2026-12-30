import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import Cropper from 'react-easy-crop';
import { showToast } from '../Toast';
import { getProfilePhoto, removeProfilePhoto, saveProfilePhoto } from '../../storage';
import { compressImage } from '../../utils/helpers';

export default function ProfilePhoto() {
  const [profilePhoto, setProfilePhoto] = useState(() => getProfilePhoto());
  const [showCrop, setShowCrop] = useState(false);
  const [cropSrc, setCropSrc] = useState(null);
  const [crop, setCrop] = useState({
    x: 0,
    y: 0,
  });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const onCropComplete = useCallback((area, areaPixels) => setCroppedAreaPixels(areaPixels), []);

  async function cropToSquare(src, area) {
    const img = new Image();
    img.src = src;
    await new Promise((resolve) => {
      img.onload = resolve;
    });
    const canvas = document.createElement('canvas');
    const size = Math.min(area.width, area.height);
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d').drawImage(img, area.x, area.y, size, size, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.75);
  }

  async function saveCrop() {
    if (!croppedAreaPixels || !cropSrc) return;
    const cropped = await cropToSquare(cropSrc, croppedAreaPixels);
    saveProfilePhoto(cropped);
    setProfilePhoto(cropped);
    setShowCrop(false);
    setCropSrc(null);
  }

  function openCrop() {
    setCropSrc(profilePhoto);
    setCrop({
      x: 0,
      y: 0,
    });
    setZoom(1);
    setShowCrop(true);
  }

  async function handleProfilePhotoUpload(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const photo = await compressImage(file, 400, 0.85);
      saveProfilePhoto(photo);
      setProfilePhoto(photo);
    } catch {
      showToast("Couldn't load that photo", 'error');
    }
    input.value = '';
  }

  return (
    <div className="form-card setting-group">
      <h3 className="card-title">Profile Photo</h3>
      <div className="pfp-section">
        <div className="pfp-circle-wrap">
          {profilePhoto ? (
            <img src={profilePhoto} className="pfp-circle" alt="Profile" />
          ) : (
            <div className="pfp-circle pfp-placeholder" />
          )}
        </div>
        <div className="pfp-actions">
          <label className="pfp-btn pfp-btn-primary">
            {profilePhoto ? 'Change Photo' : 'Upload Photo'}
            <input
              type="file"
              accept="image/*"
              style={{
                display: 'none',
              }}
              onChange={handleProfilePhotoUpload}
            />
          </label>
          {profilePhoto && (
            <button className="pfp-btn" onClick={openCrop}>
              Crop
            </button>
          )}
          {profilePhoto && (
            <button
              className="pfp-btn pfp-btn-danger"
              onClick={() => {
                removeProfilePhoto();
                setProfilePhoto(null);
              }}
            >
              Remove
            </button>
          )}
        </div>
      </div>
      {showCrop &&
        createPortal(
          <div className="crop-overlay">
            <div className="crop-area">
              <Cropper
                image={cropSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>
            <div className="crop-actions">
              <button className="btn-primary" onClick={saveCrop}>
                {'Crop & Save'}
              </button>
              <button
                className="btn-secondary"
                onClick={() => {
                  setShowCrop(false);
                  setCropSrc(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
