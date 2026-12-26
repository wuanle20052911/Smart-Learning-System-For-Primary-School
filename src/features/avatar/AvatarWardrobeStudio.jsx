import React, { useEffect, useMemo, useRef, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import ChibiAvatar from './ChibiAvatar.jsx';
import {
  AVATAR_BACKDROPS,
  drawBackdropOnCanvas,
  getBackdropById,
  readStoredBackdrop,
  saveStoredBackdrop
} from './avatarBackdrops.js';
import DressingRoomBackdrop from './DressingRoomBackdrop.jsx';
import {
  ANIMATION_BY_ID,
  AVATAR_GENDERS
} from './avatarConfig.js';
import {
  CATALOG_ITEMS,
  EYEBROW_STYLES,
  EYE_STYLES,
  HAIR_COLORS,
  MOUTH_STYLES,
  RARITY_META,
  SKIN_TONES,
  STARTER_OWNED_IDS,
  STYLE_FILTERS,
  applyAppearanceChange,
  getCategoriesForGender,
  getItemsByCategory,
  getUnownedEquippedItems,
  isItemAllowedForGender,
  isItemEquipped
} from './avatarCatalog.js';
import { CatalogItemThumb, CategoryTabIcon, INK } from './ChibiParts.jsx';

const REMOVABLE_CATEGORIES = new Set(['jacket', 'glasses', 'hat', 'backpack', 'accessory']);
const STAGE_EMOTIONS = ['happy', 'excited', 'thinking', 'wave', 'dance', 'level_up'];

function FacePartThumb({ type, option, hairColor = '#6A4433' }) {
  if (type === 'eyes') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="0 0 110 70" aria-hidden="true">
        {option.id === 'happy-arc' ? (
          <>
            <path d="M16 40 Q32 22 48 40" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
            <path d="M62 40 Q78 22 94 40" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="32" cy="36" r="17" fill="#FFFFFF" stroke={INK} strokeWidth="3.2" />
            <circle cx="32" cy="37" r="11" fill={option.iris} />
            <circle cx="28" cy="32" r="4" fill={option.highlight} />
            {option.id === 'wink' ? (
              <path d="M62 38 Q78 26 94 38" fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />
            ) : (
              <>
                <circle cx="78" cy="36" r="17" fill="#FFFFFF" stroke={INK} strokeWidth="3.2" />
                <circle cx="78" cy="37" r="11" fill={option.iris} />
                <circle cx="74" cy="32" r="4" fill={option.highlight} />
              </>
            )}
          </>
        )}
      </svg>
    );
  }
  if (type === 'eyebrows') {
    const strokeW = option.id === 'bold' ? 5.6 : option.id === 'soft' ? 3 : 4.2;
    const yDip = option.id === 'cheerful' ? 24 : 30;
    return (
      <svg className="wardrobe-thumb-svg" viewBox="0 0 110 70" aria-hidden="true">
        <path d={`M14 40 Q30 ${yDip} 46 37`} fill="none" stroke={hairColor} strokeWidth={strokeW} strokeLinecap="round" />
        <path d={`M64 37 Q80 ${yDip} 96 40`} fill="none" stroke={hairColor} strokeWidth={strokeW} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'mouth') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="0 0 110 70" aria-hidden="true">
        {option.id === 'sweet-smile' && <path d="M32 32 Q55 50 78 32" fill="none" stroke={INK} strokeWidth="4.2" strokeLinecap="round" />}
        {option.id === 'cat-smile' && <path d="M30 34 Q42 46 55 34 Q68 46 80 34" fill="none" stroke={INK} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />}
        {option.id === 'surprised' && <ellipse cx="55" cy="36" rx="10" ry="12" fill="#EA6B7C" stroke={INK} strokeWidth="3.4" />}
        {(option.id === 'happy-open' || option.id === 'big-grin') && (
          <>
            <path d="M30 28 Q55 24 80 28 C78 52, 32 52, 30 28 Z" fill="#B83B4E" stroke={INK} strokeWidth="3.6" strokeLinejoin="round" />
            <path d="M39 42 Q55 35 71 42 Q55 50 39 42 Z" fill="#FF8FA3" />
          </>
        )}
      </svg>
    );
  }
  return null;
}

export default function AvatarWardrobeStudio({
  studentId = '',
  avatar,
  draftAppearance,
  catalog = CATALOG_ITEMS,
  hasUnsavedChanges = false,
  coins = 0,
  animation,
  speech,
  saveFeedback = '',
  ownedIds = STARTER_OWNED_IDS,
  onDraftChange,
  onSaveDraft,
  onDiscardDraft,
  onSaveOwnedOnly,
  onSwitchGender,
  onRenameAvatar,
  onSaveOutfitPreset,
  onLoadOutfitPreset,
  onDeleteOutfitPreset,
  onInteract,
  onTriggerAnimation,
  onBack,
  onOpenShop
}) {
  const gender = draftAppearance?.gender === 'girl' ? 'girl' : 'boy';
  const categories = useMemo(() => getCategoriesForGender(gender), [gender]);
  const [activeCategory, setActiveCategory] = useState('shirt');
  const [styleFilter, setStyleFilter] = useState('all');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(avatar.name);
  const [presetsModalOpen, setPresetsModalOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [unownedModal, setUnownedModal] = useState(null);
  const svgRef = useRef(null);

  useEffect(() => {
    setNameDraft(avatar.name);
  }, [avatar.name]);

  useEffect(() => {
    if (!categories.some((cat) => cat.id === activeCategory)) {
      setActiveCategory('shirt');
    }
    setStyleFilter('all');
  }, [categories, activeCategory]);

  const ownedSet = useMemo(() => new Set(ownedIds), [ownedIds]);
  const currentCatMeta = categories.find((cat) => cat.id === activeCategory) || categories[0];
  const isCatalogCategory = !['face', 'eyes', 'eyebrows', 'mouth'].includes(activeCategory);

  const categoryItems = useMemo(() => {
    const items = getItemsByCategory(activeCategory, gender, catalog);
    if (styleFilter === 'all') return items;
    if (styleFilter === 'owned') return items.filter((item) => ownedSet.has(item.id));
    return items.filter((item) => item.styleTag === styleFilter);
  }, [activeCategory, gender, catalog, styleFilter, ownedSet]);

  const unownedInDraft = useMemo(
    () => getUnownedEquippedItems(draftAppearance, ownedSet, catalog),
    [draftAppearance, ownedSet, catalog]
  );

  const handleSelectItem = (item) => {
    const isOwned = ownedSet.has(item.id);
    const nextAppearance = applyAppearanceChange(draftAppearance, item);
    onDraftChange(nextAppearance, {
      speech: isOwned
        ? `Ta-da! ${item.name} hợp với tớ quá đi!`
        : `Đang mặc thử ${item.name} (${item.price} Learning Coins tại Cửa hàng)!`
    });
  };

  const handleSelectFaceFeature = (slot, value, label) => {
    const nextAppearance = applyAppearanceChange(draftAppearance, slot, value);
    onDraftChange(nextAppearance, { speech: `Đã đổi thành ${label}!` });
  };

  const handleRemoveSlot = () => {
    const slot = currentCatMeta.slot;
    const next = { ...draftAppearance, [slot]: null };
    onDraftChange(next, { speech: `Đã tháo ${currentCatMeta.label.toLowerCase()} rồi nè!` });
  };

  const handleRandomizeOwned = () => {
    const pickOwned = (catId) => {
      const owned = catalog.filter(
        (item) => item.category === catId && ownedSet.has(item.id) && isItemAllowedForGender(item, gender)
      );
      return owned.length ? owned[Math.floor(Math.random() * owned.length)] : null;
    };
    const hair = pickOwned('hair');
    const shirt = pickOwned('shirt');
    const jacket = Math.random() > 0.35 ? pickOwned('jacket') : null;
    const pants = gender === 'boy' ? pickOwned('pants') : null;
    const skirt = gender === 'girl' ? pickOwned('skirt_dress') : null;
    const shoes = pickOwned('shoes');
    const glasses = Math.random() > 0.55 ? pickOwned('glasses') : null;
    const hat = Math.random() > 0.5 ? pickOwned('hat') : null;
    const backpack = Math.random() > 0.45 ? pickOwned('backpack') : null;
    const accessory = Math.random() > 0.5 ? pickOwned('accessory') : null;
    const hairColor = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)].value;

    onDraftChange(
      {
        ...draftAppearance,
        gender,
        hairStyle: hair?.id || draftAppearance.hairStyle,
        hairColor,
        shirt: shirt?.id || draftAppearance.shirt,
        jacket: jacket?.id || null,
        pants: gender === 'boy' ? (pants?.id || draftAppearance.pants) : null,
        skirt: gender === 'girl' && skirt?.slot === 'skirt' ? skirt.id : null,
        dress: gender === 'girl' && skirt?.slot === 'dress' ? skirt.id : null,
        shoes: shoes?.id || draftAppearance.shoes,
        glasses: glasses?.id || null,
        hat: hat?.id || null,
        backpack: backpack?.id || null,
        accessory: accessory?.id || null
      },
      { speech: 'Biến hình ngẫu nhiên! Bấm Lưu trang phục nếu bạn thích nhé!' }
    );
  };

  const handleSaveClick = () => {
    if (unownedInDraft.length > 0) {
      setUnownedModal({ mode: 'save', items: unownedInDraft });
      onTriggerAnimation('sad', 'Ôi! Có món đồ chưa mua nên chưa lưu được rồi!');
      return;
    }
    onSaveDraft?.();
  };

  const handleSavePresetSubmit = (event) => {
    event.preventDefault();
    if (unownedInDraft.length > 0) {
      setPresetsModalOpen(false);
      setUnownedModal({ mode: 'preset', items: unownedInDraft });
      onTriggerAnimation('sad', 'Hãy mua các món đồ đang thử trước khi lưu bộ đồ nhé!');
      return;
    }
    const label = presetName.trim() || `Bộ đồ ${(avatar.savedOutfits?.length || 0) + 1}`;
    onSaveOutfitPreset?.(label);
    setPresetName('');
  };

  const handleRenameSubmit = (event) => {
    event.preventDefault();
    const trimmed = nameDraft.trim().slice(0, 24);
    if (trimmed) onRenameAvatar?.(trimmed);
    setEditingName(false);
  };

  const [backdropId, setBackdropId] = useState(() => readStoredBackdrop(studentId));
  const [backdropMenuOpen, setBackdropMenuOpen] = useState(false);

  const handleChooseBackdrop = (nextId) => {
    const saved = saveStoredBackdrop(studentId, nextId);
    setBackdropId(saved);
    setBackdropMenuOpen(false);
    onTriggerAnimation('happy', `Phông nền ${getBackdropById(saved).name} đẹp quá!`);
  };

  const handleSnapshot = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    try {
      const clonedSvg = svgEl.cloneNode(true);
      clonedSvg.querySelectorAll('.chibi-hitboxes, .chibi-hitbox').forEach((node) => node.remove());
      clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clonedSvg.setAttribute('width', '640');
      clonedSvg.setAttribute('height', '800');
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(clonedSvg);
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 800;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawBackdropOnCanvas(ctx, canvas.width, canvas.height, backdropId);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const link = document.createElement('a');
          link.download = `${(avatar.name || 'nhan-vat').toLowerCase().replace(/\s+/g, '-')}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
      onTriggerAnimation('happy', 'Tách! Đã chụp ảnh siêu đẹp cho bạn rồi đó!');
    } catch {
      onTriggerAnimation('happy', 'Cười tươi lên nào!');
    }
  };

  const totalUnownedCost = unownedInDraft.reduce((sum, item) => sum + (Number(item.price) || 0), 0);

  return (
    <section className="studio-shell" aria-label="Phòng thay trang phục nhân vật">
      {/* CỘT TRÁI: PHÒNG THAY ĐỒ LUNG LINH + BỤC PHÁT SÁNG 3D */}
      <div className={`studio-stage-col avatar-bg-${backdropId}`}>
        <DressingRoomBackdrop />

        <button type="button" className="studio-back-circle" onClick={onBack} title="Về phòng chơi" aria-label="Về phòng chơi">
          <SystemIcon name="back" className="avatar-ui-icon" />
        </button>

        {/* Tên nhân vật + sửa tên trực tiếp + chuyển Nam/Nữ gọn gàng */}
        <div className="studio-stage-top">
          {editingName ? (
            <form className="studio-name-edit-form" onSubmit={handleRenameSubmit}>
              <input
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                maxLength={24}
                autoFocus
                aria-label="Nhập tên nhân vật"
              />
              <button type="submit" aria-label="Lưu tên">
                <SystemIcon name="completed" className="avatar-ui-icon-xs" />
              </button>
            </form>
          ) : (
            <button type="button" className="studio-name-pill" onClick={() => setEditingName(true)} title="Bấm để đổi tên nhân vật">
              <strong>{avatar.name}</strong>
              <SystemIcon name="comment" className="avatar-ui-icon-sm" />
            </button>
          )}

          <div className="studio-gender-switch" role="group" aria-label="Chọn giới tính nhân vật">
            <button type="button" className={gender === 'boy' ? 'active boy' : ''} onClick={() => onSwitchGender('boy')}>
              <img className="studio-gender-mini-img" src="/img/avatar hs nam.png" alt="" /> Nam
            </button>
            <button type="button" className={gender === 'girl' ? 'active girl' : ''} onClick={() => onSwitchGender('girl')}>
              <img className="studio-gender-mini-img" src="/img/avatar hs nữ.png" alt="" /> Nữ
            </button>
          </div>
        </div>

        {/* Bong bóng thoại sạch đẹp */}
        {speech && (
          <div className="studio-speech" key={speech} role="status">
            <SystemIcon name={unownedInDraft.length ? 'gift' : 'messages'} className="avatar-ui-icon" />
            <span>{speech}</span>
          </div>
        )}

        {saveFeedback && (
          <div className="studio-save-pill" role="status">
            <SystemIcon name="completed" className="avatar-ui-icon-xs" /> {saveFeedback}
          </div>
        )}

        {/* Thanh công cụ dọc kính mờ bên trái */}
        <div className="studio-left-dock-wrap">
          <div className="studio-left-dock">
            <button type="button" onClick={handleSnapshot} title="Chụp ảnh nhân vật">
              <SystemIcon name="download" className="avatar-dock-icon" />
              <small>Ảnh</small>
            </button>
            <button type="button" className={backdropMenuOpen ? 'is-active' : ''} onClick={() => setBackdropMenuOpen((open) => !open)} title="Đổi phông nền">
              <span className="avatar-dock-emoji" aria-hidden="true">{getBackdropById(backdropId).icon}</span>
              <small>Nền</small>
            </button>
            <button type="button" onClick={handleRandomizeOwned} title="Phối đồ ngẫu nhiên">
              <SystemIcon name="reminder" className="avatar-dock-icon" />
              <small>Ngẫu nhiên</small>
            </button>
            <button type="button" onClick={() => setPresetsModalOpen(true)} title="Tủ bộ đồ yêu thích">
              <SystemIcon name="favorite" className="avatar-dock-icon" />
              <small>Yêu thích</small>
            </button>
            <button type="button" onClick={onDiscardDraft} disabled={!hasUnsavedChanges} title="Khôi phục trang phục đã lưu">
              <SystemIcon name="undo" className="avatar-dock-icon" />
              <small>Đặt lại</small>
            </button>
          </div>
          {backdropMenuOpen && (
            <div className="studio-backdrop-popover" role="listbox" aria-label="Chọn phông nền">
              {AVATAR_BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  className={`avatar-bg-option${backdropId === bg.id ? ' is-selected' : ''}`}
                  onClick={() => handleChooseBackdrop(bg.id)}
                >
                  <i style={{ background: bg.swatch }}>{bg.icon}</i>
                  <span>{bg.name}</span>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className={`studio-save-dock-btn${unownedInDraft.length ? ' is-locked' : ''}${hasUnsavedChanges ? ' is-dirty' : ''}`}
            onClick={handleSaveClick}
          >
            <SystemIcon name={unownedInDraft.length ? 'alert' : 'completed'} className="avatar-dock-icon" />
            <small>{unownedInDraft.length ? `Chưa mua (${unownedInDraft.length})` : 'Lưu trang phục'}</small>
          </button>
        </div>

        {/* Sân khấu nhân vật 3D đứng trên bục vòng sáng lung linh */}
        <div className="studio-character-zone">
          <div className="studio-glow-podium" aria-hidden="true">
            <span className="podium-ring-outer" />
            <span className="podium-ring-inner" />
          </div>
          <ChibiAvatar
            svgRef={svgRef}
            appearance={draftAppearance}
            catalog={catalog}
            animation={animation}
            size="lg"
            interactive
            onInteract={onInteract}
            label={`Nhân vật ${avatar.name}`}
          />
        </div>

        {/* Hàng biểu cảm tròn phía dưới */}
        <div className="studio-emotion-row" role="group" aria-label="Thử biểu cảm nhân vật">
          {STAGE_EMOTIONS.map((id) => {
            const meta = ANIMATION_BY_ID[id];
            return (
              <button
                key={id}
                type="button"
                className={`studio-emotion-btn${animation === id ? ' active' : ''}`}
                onClick={() => onTriggerAnimation(id)}
                title={meta.label}
                aria-label={meta.label}
              >
                <SystemIcon name={meta.icon} className="avatar-emotion-icon" />
              </button>
            );
          })}
        </div>
      </div>

      {/* CỘT GIỮA: THANH DANH MỤC DỌC KÍNH MỜ TÍM NHẠT + ICON TRẮNG SẮC NÉT */}
      <nav className="studio-cat-rail" aria-label="Danh mục bộ phận tùy chỉnh">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`studio-cat-btn${activeCategory === cat.id ? ' active' : ''}`}
            onClick={() => setActiveCategory(cat.id)}
            title={cat.label}
            aria-label={cat.label}
            aria-pressed={activeCategory === cat.id}
          >
            <CategoryTabIcon categoryId={cat.id} />
            <span>{cat.shortLabel}</span>
          </button>
        ))}
      </nav>

      {/* CỘT PHẢI: KHUNG TRẮNG GỌN GÀNG + BỘ LỌC PHONG CÁCH + LƯỚI 4 CỘT */}
      <div className="studio-panel-col">
        {isCatalogCategory ? (
          <div className="studio-filter-bar" role="group" aria-label="Lọc theo phong cách">
            {STYLE_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={styleFilter === filter.id ? 'active' : ''}
                onClick={() => setStyleFilter(filter.id)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="studio-panel-title-row">
            <h2>{currentCatMeta.label}</h2>
            <span>{gender === 'boy' ? 'Học sinh nam' : 'Học sinh nữ'}</span>
          </div>
        )}

        {activeCategory === 'face' && (
          <div className="studio-swatch-strip">
            <span>Màu da:</span>
            <div className="studio-swatches">
              {SKIN_TONES.map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  className={`studio-swatch${draftAppearance.skinTone === tone.value ? ' active' : ''}`}
                  style={{ background: tone.value }}
                  onClick={() => handleSelectFaceFeature('skinTone', tone.value, tone.label)}
                  title={tone.label}
                  aria-label={`Chọn màu da ${tone.label}`}
                />
              ))}
            </div>
          </div>
        )}

        {activeCategory === 'hair' && (
          <div className="studio-swatch-strip">
            <span>Màu tóc:</span>
            <div className="studio-swatches">
              {HAIR_COLORS.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  className={`studio-swatch${draftAppearance.hairColor === swatch.value ? ' active' : ''}`}
                  style={{ background: swatch.value }}
                  onClick={() => handleSelectFaceFeature('hairColor', swatch.value, `màu tóc ${swatch.label}`)}
                  title={swatch.label}
                  aria-label={`Chọn màu tóc ${swatch.label}`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Nội dung lưới 4 cột */}
        {activeCategory === 'face' && (
          <div className="studio-gender-grid">
            {Object.values(AVATAR_GENDERS).map((g) => (
              <button
                key={g.id}
                type="button"
                className={`studio-item-card studio-gender-tile${gender === g.id ? ' active' : ''}`}
                onClick={() => onSwitchGender(g.id)}
              >
                <img className="studio-gender-avatar-img" src={g.id === 'boy' ? '/img/avatar hs nam.png' : '/img/avatar hs nữ.png'} alt="" />
                <strong>{g.label}</strong>
                <small>{g.tagline}</small>
              </button>
            ))}
          </div>
        )}

        {activeCategory === 'eyes' && (
          <div className="studio-item-grid">
            {EYE_STYLES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`studio-item-card${draftAppearance.eyeStyle === opt.id ? ' active' : ''}`}
                onClick={() => handleSelectFaceFeature('eyeStyle', opt.id, opt.label)}
              >
                <FacePartThumb type="eyes" option={opt} />
                <span className="studio-item-name">{opt.label}</span>
              </button>
            ))}
          </div>
        )}

        {activeCategory === 'eyebrows' && (
          <div className="studio-item-grid">
            {EYEBROW_STYLES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`studio-item-card${draftAppearance.eyebrowStyle === opt.id ? ' active' : ''}`}
                onClick={() => handleSelectFaceFeature('eyebrowStyle', opt.id, opt.label)}
              >
                <FacePartThumb type="eyebrows" option={opt} hairColor={draftAppearance.hairColor} />
                <span className="studio-item-name">{opt.label}</span>
              </button>
            ))}
          </div>
        )}

        {activeCategory === 'mouth' && (
          <div className="studio-item-grid">
            {MOUTH_STYLES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`studio-item-card${draftAppearance.mouthStyle === opt.id ? ' active' : ''}`}
                onClick={() => handleSelectFaceFeature('mouthStyle', opt.id, opt.label)}
              >
                <FacePartThumb type="mouth" option={opt} />
                <span className="studio-item-name">{opt.label}</span>
              </button>
            ))}
          </div>
        )}

        {isCatalogCategory && (
          <div className="studio-item-grid">
            {REMOVABLE_CATEGORIES.has(activeCategory) && (
              <button
                type="button"
                className={`studio-item-card studio-remove-tile${!draftAppearance[currentCatMeta.slot] ? ' active' : ''}`}
                onClick={handleRemoveSlot}
              >
                <span className="studio-remove-circle" aria-hidden="true">
                  <SystemIcon name="close-red" className="avatar-ui-icon-lg" />
                </span>
                <span className="studio-item-name">Không mặc</span>
              </button>
            )}

            {categoryItems.map((item) => {
              const equipped = isItemEquipped(draftAppearance, item);
              const owned = ownedSet.has(item.id);
              const rarity = RARITY_META[item.rarity] || RARITY_META.common;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`studio-item-card${equipped ? ' active' : ''}${owned ? '' : ' is-locked'}`}
                  onClick={() => handleSelectItem(item)}
                  title={`${item.name} — ${item.description}`}
                >
                  <span className={`studio-badge${equipped && owned ? ' equipped' : equipped && !owned ? ' trying' : owned ? ' owned' : ' price'}`}>
                    {equipped && owned ? 'Đang mặc' : equipped && !owned ? 'Mặc thử' : owned ? 'Đã có' : <><SystemIcon name="star" className="avatar-ui-icon-tiny" /> {item.price}</>}
                  </span>
                  <CatalogItemThumb item={item} hairColor={draftAppearance.hairColor} />
                  <span className="studio-item-name">{item.name}</span>
                  {item.rarity !== 'common' && (
                    <span className="studio-rarity" style={{ color: rarity.color }}>{rarity.label}</span>
                  )}
                </button>
              );
            })}

            {!categoryItems.length && (
              <p className="studio-empty-grid">Chưa có vật phẩm thuộc phong cách này.</p>
            )}
          </div>
        )}
      </div>

      {/* HỘP THOẠI BỘ ĐỒ YÊU THÍCH (MỞ TỪ NÚT YÊU THÍCH) */}
      {presetsModalOpen && (
        <div className="dressup-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="presets-modal-title" onClick={() => setPresetsModalOpen(false)}>
          <div className="dressup-modal" onClick={(event) => event.stopPropagation()}>
            <div className="dressup-modal-icon" aria-hidden="true"><SystemIcon name="favorite" className="avatar-modal-icon" /></div>
            <h3 id="presets-modal-title">Tủ bộ đồ yêu thích ({avatar.savedOutfits?.length || 0}/4)</h3>
            <p>Lưu bộ trang phục bạn đang mặc để đổi nhanh chỉ bằng một chạm!</p>
            <form className="dressup-preset-form" onSubmit={handleSavePresetSubmit} style={{ marginBottom: 14 }}>
              <input
                value={presetName}
                onChange={(event) => setPresetName(event.target.value)}
                maxLength={20}
                placeholder="Tên bộ đồ (VD: Đi học, Dã ngoại...)"
                aria-label="Tên bộ trang phục muốn lưu"
              />
              <button type="submit" disabled={(avatar.savedOutfits?.length || 0) >= 4}>
                Lưu bộ này
              </button>
            </form>
            {avatar.savedOutfits?.length ? (
              <div className="dressup-preset-list" style={{ justifyContent: 'center', marginBottom: 14 }}>
                {avatar.savedOutfits.map((preset) => (
                  <div className="dressup-preset-chip" key={preset.id}>
                    <button
                      type="button"
                      className="dressup-preset-apply"
                      onClick={() => {
                        onLoadOutfitPreset?.(preset);
                        setPresetsModalOpen(false);
                      }}
                    >
                      <SystemIcon name="star" className="avatar-ui-icon-xs" /> {preset.name}
                    </button>
                    <button type="button" className="dressup-preset-del" onClick={() => onDeleteOutfitPreset?.(preset.id)} aria-label={`Xóa ${preset.name}`}>
                      <SystemIcon name="delete" className="avatar-ui-icon-xs" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 12, color: '#8A7B96' }}>Chưa có bộ đồ nào được lưu.</p>
            )}
            <button type="button" className="dressup-modal-btn ghost" onClick={() => setPresetsModalOpen(false)}>
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* HỘP THOẠI THÔNG BÁO CHƯA MUA / KHÔNG ĐỦ LEARNING COINS KHI BẤM LƯU */}
      {unownedModal && (
        <div className="dressup-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="unowned-modal-title" onClick={() => setUnownedModal(null)}>
          <div className="dressup-modal" onClick={(event) => event.stopPropagation()}>
            <div className="dressup-modal-icon" aria-hidden="true"><SystemIcon name="alert" className="avatar-modal-icon" /></div>
            <h3 id="unowned-modal-title">Chưa đủ Learning Coins để lưu!</h3>
            <p>
              Bạn đang mặc thử <strong>{unownedModal.items.length} món đồ</strong> chưa mua.
              {coins < totalUnownedCost ? (
                <> Tổng giá là <strong>{totalUnownedCost} Learning Coins</strong>, nhưng hiện bạn mới có <strong>{coins} xu</strong> (còn thiếu <strong>{totalUnownedCost - coins} xu</strong>).</>
              ) : (
                <> Hãy vào <strong>Cửa hàng thời trang</strong> mua với tổng giá <strong>{totalUnownedCost} Learning Coins</strong> trước khi lưu nhé!</>
              )}
            </p>
            <ul className="dressup-modal-list">
              {unownedModal.items.map((item) => (
                <li key={item.id}>
                  <CatalogItemThumb item={item} hairColor={draftAppearance.hairColor} />
                  <div>
                    <strong>{item.name}</strong>
                    <small>{item.description}</small>
                  </div>
                  <span className="dressup-modal-price"><SystemIcon name="star" className="avatar-ui-icon-tiny" /> {item.price} xu</span>
                </li>
              ))}
            </ul>
            <div className="dressup-modal-actions">
              {onOpenShop && (
                <button
                  type="button"
                  className="dressup-modal-btn primary"
                  onClick={() => {
                    setUnownedModal(null);
                    onOpenShop();
                  }}
                >
                  <SystemIcon name="gift" className="avatar-ui-icon-sm" /> Vào Cửa hàng
                </button>
              )}
              <button
                type="button"
                className="dressup-modal-btn secondary"
                onClick={() => {
                  setUnownedModal(null);
                  onSaveOwnedOnly?.();
                }}
              >
                <SystemIcon name="completed" className="avatar-ui-icon-sm" /> Bỏ món chưa mua &amp; Lưu phần đã có
              </button>
              <button
                type="button"
                className="dressup-modal-btn ghost"
                onClick={() => setUnownedModal(null)}
              >
                Tiếp tục mặc thử
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
