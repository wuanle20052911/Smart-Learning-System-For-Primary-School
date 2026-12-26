import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SystemIcon from '../components/SystemIcon.jsx';
import ChibiAvatar from '../features/avatar/ChibiAvatar.jsx';
import DressingRoomBackdrop from '../features/avatar/DressingRoomBackdrop.jsx';
import AvatarWardrobeStudio from '../features/avatar/AvatarWardrobeStudio.jsx';
import AvatarShopView from '../features/avatar/AvatarShopView.jsx';
import AvatarAchievementsView from '../features/avatar/AvatarAchievementsView.jsx';
import {
  ANIMATION_BY_ID,
  AVATAR_ANIMATIONS,
  AVATAR_GENDERS,
  computeAvatarLevel,
  createDefaultAvatarState,
  getPreviewStorageKey,
  getTouchReaction,
  normalizeAvatarState,
  pickRandomItem
} from '../features/avatar/avatarConfig.js';
import {
  CATALOG_ITEMS,
  STARTER_OWNED_IDS,
  applyAppearanceChange,
  getUnownedEquippedItems,
  mergeCatalogItems,
  sanitizeAppearanceForGender,
  stripUnownedItems
} from '../features/avatar/avatarCatalog.js';
import { playAvatarSound } from '../features/avatar/avatarSound.js';
import '../features/avatar/avatar.css';

const QUICK_DOCK_IDS = ['wave', 'happy', 'excited', 'dance', 'thinking', 'level_up'];

function loadLocalAvatar(studentId, profileGender, ownedIds = STARTER_OWNED_IDS) {
  const fallbackGender = profileGender === 'female' ? 'girl' : 'boy';
  try {
    const saved = JSON.parse(localStorage.getItem(getPreviewStorageKey(studentId)) || 'null');
    const normalized = normalizeAvatarState(saved, fallbackGender);
    const safeGender = normalized.gender;
    const cleanAppearance = stripUnownedItems(
      sanitizeAppearanceForGender(normalized.appearance, safeGender),
      AVATAR_GENDERS[safeGender].defaultAppearance,
      ownedIds
    );
    return { ...normalized, appearance: cleanAppearance };
  } catch {
    return createDefaultAvatarState(fallbackGender);
  }
}

export default function AvatarCompanionPage({ api, readSession, Header, Brand, go, logout }) {
  const session = readSession();
  const studentId = session?.user?.id || session?.profile?.id || 'guest';
  const profileGender = session?.profile?.gender;
  const storageKey = getPreviewStorageKey(studentId);

  const [avatar, setAvatar] = useState(() => loadLocalAvatar(studentId, profileGender));
  const [draftAppearance, setDraftAppearance] = useState(() => loadLocalAvatar(studentId, profileGender).appearance);
  const [catalog, setCatalog] = useState(CATALOG_ITEMS);
  const [ownedIds, setOwnedIds] = useState(STARTER_OWNED_IDS);
  const [wallet, setWallet] = useState({ balance: 0, lifetime_earned: 0, lifetime_spent: 0 });
  const [rewardRules, setRewardRules] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [stats, setStats] = useState({});
  const [migrationReady, setMigrationReady] = useState(true);
  const [loadingState, setLoadingState] = useState(true);

  const [activeTab, setActiveTab] = useState('wardrobe');
  const [animation, setAnimation] = useState('wave');
  const [speech, setSpeech] = useState('Xin chào! Thay từng món đồ độc lập rồi bấm Lưu trang phục nhé!');
  const [saveFeedback, setSaveFeedback] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [points, setPoints] = useState(() => {
    try {
      return Number(JSON.parse(localStorage.getItem('mathjoy-progress') || '{}').xp) || 0;
    } catch {
      return 0;
    }
  });
  const resetTimerRef = useRef(null);
  const feedbackTimerRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('companion-starry-body');
    return () => document.body.classList.remove('companion-starry-body');
  }, []);

  const loadAvatarStateFromServer = useCallback(async () => {
    setLoadingState(true);
    try {
      const data = await api('/api/avatar/state');
      const mergedCatalog = mergeCatalogItems(data.catalog);
      const nextOwned = Array.isArray(data.ownedItemIds) && data.ownedItemIds.length
        ? data.ownedItemIds
        : STARTER_OWNED_IDS;

      setCatalog(mergedCatalog);
      setOwnedIds(nextOwned);
      setWallet(data.wallet || { balance: 0, lifetime_earned: 0, lifetime_spent: 0 });
      setRewardRules(data.rewardRules || []);
      setTransactions(data.transactions || []);
      setAchievements(data.achievements || []);
      setStats(data.stats || {});
      setMigrationReady(data.migrationReady !== false);

      if (data.avatar) {
        const normalized = normalizeAvatarState(
          {
            name: data.avatar.name,
            gender: data.avatar.gender,
            appearance: data.avatar.appearance,
            savedOutfits: data.avatar.saved_outfits || []
          },
          profileGender === 'female' ? 'girl' : 'boy'
        );
        const clean = stripUnownedItems(
          sanitizeAppearanceForGender(normalized.appearance, normalized.gender, mergedCatalog),
          AVATAR_GENDERS[normalized.gender].defaultAppearance,
          nextOwned,
          mergedCatalog
        );
        const fullState = { ...normalized, appearance: clean };
        setAvatar(fullState);
        setDraftAppearance(clean);
        try { localStorage.setItem(storageKey, JSON.stringify(fullState)); } catch {}
      }
    } catch {
      // Giữ trạng thái cục bộ nếu mất kết nối tạm thời
    } finally {
      setLoadingState(false);
    }
  }, [api, profileGender, storageKey]);

  useEffect(() => {
    loadAvatarStateFromServer();
  }, [loadAvatarStateFromServer]);

  useEffect(() => {
    let active = true;
    api('/api/leaderboard/class')
      .then(({ leaderboard = [] }) => {
        if (!active) return;
        const me = leaderboard.find((entry) => entry.student_id === studentId);
        if (me && Number.isFinite(Number(me.points))) setPoints(Number(me.points));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [api, studentId]);

  useEffect(() => {
    resetTimerRef.current = window.setTimeout(() => setAnimation('idle'), 2200);
    return () => {
      window.clearTimeout(resetTimerRef.current);
      window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const showSaveToast = (msg) => {
    setSaveFeedback(msg);
    window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setSaveFeedback(''), 3200);
  };

  const triggerAnimation = (animId, customSpeech, soundOverride) => {
    const meta = ANIMATION_BY_ID[animId] || ANIMATION_BY_ID.idle;
    setAnimation(meta.id);
    setSpeech(customSpeech || pickRandomItem(meta.lines) || 'Hihi!');
    if (meta.id !== 'idle') {
      playAvatarSound(soundOverride || meta.id, soundEnabled);
    }
    window.clearTimeout(resetTimerRef.current);
    if (!meta.loop && meta.durationMs > 0) {
      resetTimerRef.current = window.setTimeout(() => {
        setAnimation('idle');
      }, meta.durationMs);
    }
  };

  const persistAvatarEverywhere = async (nextState) => {
    setAvatar(nextState);
    try { localStorage.setItem(storageKey, JSON.stringify(nextState)); } catch {}
    if (!migrationReady) return;
    try {
      await api('/api/avatar/appearance', {
        method: 'PUT',
        body: JSON.stringify({
          name: nextState.name,
          gender: nextState.gender,
          appearance: nextState.appearance,
          savedOutfits: nextState.savedOutfits || []
        })
      });
    } catch (error) {
      console.error('Could not persist avatar to Supabase:', error);
    }
  };

  const handleTouchZone = (zoneId) => {
    const reaction = getTouchReaction(zoneId);
    triggerAnimation(reaction.animation, reaction.message, reaction.sound);
  };

  const switchGender = (nextGender) => {
    if (nextGender === draftAppearance.gender && nextGender === avatar.gender) return;
    const preset = AVATAR_GENDERS[nextGender];
    const shouldReplaceDefaultName = !avatar.name
      || avatar.name === AVATAR_GENDERS.boy.defaultName
      || avatar.name === AVATAR_GENDERS.girl.defaultName;
    const nextName = shouldReplaceDefaultName ? preset.defaultName : avatar.name;
    const nextAppearance = sanitizeAppearanceForGender(
      {
        ...preset.defaultAppearance,
        skinTone: draftAppearance.skinTone || preset.defaultAppearance.skinTone,
        eyeStyle: draftAppearance.eyeStyle || preset.defaultAppearance.eyeStyle,
        mouthStyle: draftAppearance.mouthStyle || preset.defaultAppearance.mouthStyle,
        jacket: draftAppearance.jacket,
        glasses: draftAppearance.glasses,
        hat: draftAppearance.hat,
        backpack: draftAppearance.backpack,
        accessory: draftAppearance.accessory
      },
      nextGender,
      catalog
    );
    const ownedClean = stripUnownedItems(nextAppearance, preset.defaultAppearance, ownedIds, catalog);
    setDraftAppearance(ownedClean);
    persistAvatarEverywhere({
      ...avatar,
      gender: nextGender,
      name: nextName,
      appearance: ownedClean
    });
    triggerAnimation('dress_up', `Xin chào! Tớ là ${nextName} (${preset.label}) đây!`, 'dress_up');
  };

  const handleRenameAvatar = (trimmedName) => {
    if (!trimmedName) return;
    persistAvatarEverywhere({ ...avatar, name: trimmedName.slice(0, 24) });
    triggerAnimation('happy', `Tớ thích tên ${trimmedName} lắm luôn!`, 'happy');
  };

  const handleDraftChange = (nextAppearance, { speech: customSpeech } = {}) => {
    const safeGender = nextAppearance?.gender === 'girl' ? 'girl' : 'boy';
    setDraftAppearance(sanitizeAppearanceForGender(nextAppearance, safeGender, catalog));
    triggerAnimation('dress_up', customSpeech || 'Ta-da! Trông thật tuyệt vời!', 'dress_up');
  };

  const handleSaveDraft = () => {
    if (getUnownedEquippedItems(draftAppearance, ownedIds, catalog).length > 0) return;
    const safeGender = draftAppearance.gender === 'girl' ? 'girl' : 'boy';
    const clean = sanitizeAppearanceForGender(draftAppearance, safeGender, catalog);
    persistAvatarEverywhere({ ...avatar, gender: safeGender, appearance: clean });
    setDraftAppearance(clean);
    showSaveToast('Đã lưu trang phục lên hệ thống thành công!');
    triggerAnimation('happy', 'Đã lưu bộ trang phục mới rồi nè! Đẹp quá đi!', 'happy');
  };

  const handleSaveOwnedOnly = () => {
    const cleaned = stripUnownedItems(draftAppearance, avatar.appearance, ownedIds, catalog);
    const safeGender = cleaned.gender === 'girl' ? 'girl' : 'boy';
    persistAvatarEverywhere({ ...avatar, gender: safeGender, appearance: cleaned });
    setDraftAppearance(cleaned);
    showSaveToast('Đã bỏ món chưa mua và lưu phần đã sở hữu!');
    triggerAnimation('dress_up', 'Đã giữ lại toàn bộ đồ bạn đã có và lưu xong rồi nè!', 'dress_up');
  };

  const handleDiscardDraft = () => {
    setDraftAppearance(avatar.appearance);
    triggerAnimation('wave', 'Đã quay về bộ trang phục đã lưu trước đó!', 'pop');
  };

  const handleSaveOutfitPreset = (label) => {
    if ((avatar.savedOutfits?.length || 0) >= 4) return;
    if (getUnownedEquippedItems(draftAppearance, ownedIds, catalog).length > 0) return;
    const clean = sanitizeAppearanceForGender(draftAppearance, draftAppearance.gender, catalog);
    const preset = {
      id: `preset-${Date.now()}`,
      name: label.slice(0, 20),
      appearance: { ...clean }
    };
    persistAvatarEverywhere({
      ...avatar,
      gender: clean.gender,
      appearance: clean,
      savedOutfits: [...(avatar.savedOutfits || []), preset]
    });
    setDraftAppearance(clean);
    showSaveToast(`Đã lưu bộ "${preset.name}"!`);
    triggerAnimation('happy', `Đã lưu bộ "${preset.name}" vào tủ đồ yêu thích!`, 'happy');
  };

  const handleLoadOutfitPreset = (preset) => {
    if (!preset?.appearance) return;
    const targetGender = preset.appearance.gender === 'girl' ? 'girl' : 'boy';
    const clean = stripUnownedItems(
      sanitizeAppearanceForGender(preset.appearance, targetGender, catalog),
      AVATAR_GENDERS[targetGender].defaultAppearance,
      ownedIds,
      catalog
    );
    setDraftAppearance(clean);
    persistAvatarEverywhere({
      ...avatar,
      gender: targetGender,
      appearance: clean
    });
    showSaveToast(`Đã mặc bộ "${preset.name}"!`);
    triggerAnimation('dress_up', `Mặc lại bộ "${preset.name}" thật xinh xắn!`, 'dress_up');
  };

  const handleDeleteOutfitPreset = (presetId) => {
    persistAvatarEverywhere({
      ...avatar,
      savedOutfits: (avatar.savedOutfits || []).filter((item) => item.id !== presetId)
    });
  };

  // Mua vật phẩm tại Cửa hàng (xử lý an toàn bằng RPC Supabase, chống trừ tiền 2 lần)
  const handlePurchaseItem = async (item) => {
    const result = await api('/api/avatar/shop/purchase', {
      method: 'POST',
      body: JSON.stringify({ itemId: item.id })
    });
    setOwnedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    setWallet((prev) => ({
      ...prev,
      balance: Number(result.balance ?? prev.balance),
      lifetime_spent: (Number(prev.lifetime_spent) || 0) + (Number(result.price) || 0)
    }));
    triggerAnimation('excited', `Yeah! Đã sở hữu ${item.name} rồi! Tuyệt quá đi!`, 'level_up');
    loadAvatarStateFromServer();
    return result;
  };

  const handleEquipOwnedItem = (item) => {
    const next = sanitizeAppearanceForGender(applyAppearanceChange(avatar.appearance, item), avatar.gender, catalog);
    setDraftAppearance(next);
    persistAvatarEverywhere({ ...avatar, appearance: next });
    triggerAnimation('dress_up', `Ta-da! Đã mặc ${item.name} ngay lập tức!`, 'dress_up');
  };

  const handleClaimMilestone = async (milestone) => {
    const result = await api('/api/avatar/rewards/claim', {
      method: 'POST',
      body: JSON.stringify({ milestone })
    });
    if (result?.reward?.awarded) {
      triggerAnimation('excited', `Chúc mừng! Nhận +${result.reward.coins_added} Learning Coins!`, 'level_up');
      await loadAvatarStateFromServer();
    }
    return result;
  };

  const handleSwitchTab = (nextTab) => {
    if (nextTab === 'wardrobe') {
      setDraftAppearance(avatar.appearance);
    }
    setActiveTab(nextTab);
  };

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draftAppearance) !== JSON.stringify(avatar.appearance),
    [draftAppearance, avatar.appearance]
  );

  const levelInfo = computeAvatarLevel(points);
  const currentAnimMeta = ANIMATION_BY_ID[animation] || ANIMATION_BY_ID.idle;
  const coins = Number(wallet?.balance) || 0;

  return <>
    <Header Brand={Brand} readSession={readSession} go={go} logout={logout}>
      <a className="nav-chip companion-chip" href="/learn" onClick={(event) => { event.preventDefault(); go('/learn'); }}>
        <SystemIcon name="lesson" className="avatar-ui-icon" />
        <span>Về học tập</span>
      </a>
    </Header>

    <main className="companion-page companion-starry-page">
      <div className="studio-nav-bar">
        <nav className="studio-main-tabs" aria-label="Khu vực Bạn Đồng Hành">
          <button type="button" className={`studio-pill-tab${activeTab === 'room' ? ' active' : ''}`} onClick={() => handleSwitchTab('room')}>
            <SystemIcon name="profile" className="avatar-ui-icon" />
            <span>Nhân vật của em</span>
          </button>
          <button type="button" className={`studio-pill-tab${activeTab === 'wardrobe' ? ' active' : ''}`} onClick={() => handleSwitchTab('wardrobe')}>
            <SystemIcon name="star" className="avatar-ui-icon" />
            <span>Tủ đồ của em</span>
          </button>
          <button type="button" className={`studio-pill-tab${activeTab === 'shop' ? ' active' : ''}`} onClick={() => handleSwitchTab('shop')}>
            <SystemIcon name="gift" className="avatar-ui-icon" />
            <span>Cửa hàng thời trang</span>
          </button>
          <button type="button" className={`studio-pill-tab${activeTab === 'achievements' ? ' active' : ''}`} onClick={() => handleSwitchTab('achievements')}>
            <SystemIcon name="teacher-trophy" className="avatar-ui-icon" />
            <span>Thành tích học tập</span>
          </button>
        </nav>

        <div className="studio-currency-pills">
          <span className="studio-dark-pill" title="Số dư Learning Coins">
            <SystemIcon name="star" className="avatar-ui-icon" />
            <b>{loadingState ? '...' : coins.toLocaleString('vi-VN')}</b>
          </span>
          <span className="studio-dark-pill level" title="Cấp độ nhân vật">
            <SystemIcon name="diamond" className="avatar-ui-icon" />
            <b>Cấp {levelInfo.level}</b>
          </span>
          <button
            type="button"
            className="studio-dark-pill sound-btn"
            onClick={() => setSoundEnabled((value) => !value)}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Tắt âm thanh nhân vật' : 'Bật âm thanh nhân vật'}
          >
            <SystemIcon
              name={soundEnabled ? 'bell-yellow' : 'bell'}
              className={`avatar-ui-icon${soundEnabled ? '' : ' avatar-muted-icon'}`}
            />
          </button>
        </div>
      </div>

      {activeTab === 'wardrobe' ? (
        <AvatarWardrobeStudio
          studentId={studentId}
          avatar={avatar}
          draftAppearance={draftAppearance}
          catalog={catalog}
          hasUnsavedChanges={hasUnsavedChanges}
          coins={coins}
          animation={animation}
          speech={speech}
          saveFeedback={saveFeedback}
          ownedIds={ownedIds}
          onDraftChange={handleDraftChange}
          onSaveDraft={handleSaveDraft}
          onDiscardDraft={handleDiscardDraft}
          onSaveOwnedOnly={handleSaveOwnedOnly}
          onSwitchGender={switchGender}
          onRenameAvatar={handleRenameAvatar}
          onSaveOutfitPreset={handleSaveOutfitPreset}
          onLoadOutfitPreset={handleLoadOutfitPreset}
          onDeleteOutfitPreset={handleDeleteOutfitPreset}
          onInteract={handleTouchZone}
          onTriggerAnimation={triggerAnimation}
          onBack={() => go('/learn')}
          onOpenShop={() => handleSwitchTab('shop')}
        />
      ) : activeTab === 'shop' ? (
        <AvatarShopView
          avatar={avatar}
          catalog={catalog}
          ownedIds={ownedIds}
          coins={coins}
          migrationReady={migrationReady}
          animation={animation}
          speech={speech}
          onInteract={handleTouchZone}
          onPurchaseItem={handlePurchaseItem}
          onEquipOwnedItem={handleEquipOwnedItem}
          onTriggerAnimation={triggerAnimation}
        />
      ) : activeTab === 'achievements' ? (
        <AvatarAchievementsView
          wallet={wallet}
          stats={stats}
          achievements={achievements}
          rewardRules={rewardRules}
          transactions={transactions}
          migrationReady={migrationReady}
          onClaimMilestone={handleClaimMilestone}
        />
      ) : (
        <div className="companion-grid starry-room-grid">
          <section className="studio-stage-col room-stage-card" aria-label="Phòng tương tác nhân vật">
            <DressingRoomBackdrop />
            <div className="studio-stage-top">
              <div className="studio-name-pill">
                <strong>{avatar.name}</strong>
                <span style={{ fontSize: 12, color: '#6459B8', fontWeight: 800 }}>Cấp {levelInfo.level} · {currentAnimMeta.label}</span>
              </div>
            </div>

            <div className="studio-speech" role="status" key={speech}>
              <SystemIcon name="messages" className="avatar-ui-icon" />
              <span>{speech}</span>
            </div>

            <div className="studio-character-zone">
              <div className="studio-glow-podium" aria-hidden="true">
                <span className="podium-ring-outer" />
                <span className="podium-ring-inner" />
              </div>
              <ChibiAvatar
                appearance={avatar.appearance}
                catalog={catalog}
                animation={animation}
                size="lg"
                interactive
                onInteract={handleTouchZone}
                label={`Nhân vật ${avatar.name} đang ở trạng thái ${currentAnimMeta.label}`}
              />
            </div>

            <div className="companion-quick-dock" role="group" aria-label="Hành động nhanh với nhân vật">
              {QUICK_DOCK_IDS.map((id) => {
                const item = ANIMATION_BY_ID[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className={`dock-circle-btn tone-${item.tone}${animation === id ? ' active' : ''}`}
                    onClick={() => triggerAnimation(id)}
                  >
                    <SystemIcon name={item.icon} className="avatar-dock-icon" />
                    <small>{item.label}</small>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="companion-side-stack">
            <section className="studio-side-glass-card">
              <h2><SystemIcon name="profile" className="avatar-ui-icon" /> Phòng chơi Bạn Đồng Hành</h2>
              <p>Chạm trực tiếp vào đầu, má, bụng, tay hoặc giày của <b>{avatar.name}</b> để xem phản ứng bất ngờ!</p>
              <div className="companion-room-shortcuts">
                <button type="button" className="studio-cta-violet" onClick={() => handleSwitchTab('wardrobe')}>
                  <SystemIcon name="star" className="avatar-ui-icon-sm" />
                  <span>Mở Tủ đồ thay trang phục</span>
                </button>
                <button type="button" className="studio-cta-soft" onClick={() => handleSwitchTab('shop')}>
                  <SystemIcon name="gift" className="avatar-ui-icon-sm" />
                  <span>Mở Cửa hàng thời trang ({coins.toLocaleString('vi-VN')} xu)</span>
                </button>
                <button type="button" className="studio-cta-soft" onClick={() => handleSwitchTab('achievements')}>
                  <SystemIcon name="teacher-trophy" className="avatar-ui-icon-sm" />
                  <span>Xem Thành tích &amp; Nhận thưởng</span>
                </button>
              </div>
            </section>

            <section className="studio-side-glass-card">
              <h2><SystemIcon name="video-lesson" className="avatar-ui-icon" /> Bảng thử 9 hoạt ảnh</h2>
              <div className="anim-grid">
                {AVATAR_ANIMATIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`anim-tile-btn starry-anim-tile${animation === item.id ? ' active' : ''}`}
                    onClick={() => triggerAnimation(item.id)}
                  >
                    <SystemIcon name={item.icon} className="avatar-dock-icon" />
                    <small>{item.label}</small>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}
    </main>
  </>;
}
