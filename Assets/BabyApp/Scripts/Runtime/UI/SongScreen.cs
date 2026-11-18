using System;
using System.Collections;
using BabyApp.Core;
using BabyApp.Data;
using UnityEngine;
using UnityEngine.UI;

namespace BabyApp.UI
{
    /// <summary>
    /// 兒歌：上面一隻大小熊，下面一排歌（每格一張圖，沒有字）。點一格，小熊念出歌名，然後旋律響起來——
    /// 小熊每一拍壓一下身體、左右歪頭，每小節第一拍跳一下；每一個音從牠旁邊冒出一個音符往上飄，
    /// 音越高冒得越高，看得出旋律在上上下下。
    ///
    /// 只有旋律（木琴音色），沒有人聲也沒有歌詞：要大人或小孩自己跟著唱。
    /// 一首播完就停，不會自動接下一首；播放中再點同一首不會從頭來（小孩連點的話歌會永遠唱不完），
    /// 只給反應；點另一首就換歌。沒有分數、對錯、收集。
    ///
    /// 音符表在 <see cref="SongBook"/>，旋律檔是 Editor 照同一份表合成的。
    /// 跟拍子靠的是聲音實際播到的位置（<see cref="VoiceService.SongTime"/>），不是自己數時間。
    /// </summary>
    public class SongScreen : MonoBehaviour
    {
        private enum State { Idle, Intro, Playing }

        [SerializeField] private Mascot mascot;
        [SerializeField] private Button mascotButton;
        [SerializeField] private HoldButton homeButton;

        [Header("歌（順序全部跟 SongBook.All 一樣，重建場景時接上）")]
        [SerializeField] private string[] songIds;
        [SerializeField] private Button[] songButtons;
        [SerializeField] private Pulse[] songPulses;
        [SerializeField] private AudioClip[] melodies;
        [SerializeField] private AudioClip[] titlesZh;
        [SerializeField] private AudioClip[] titlesEn;

        [Header("飄的音符")]
        [Tooltip("音符都在這層；它自己沒有圖，不會擋到點擊")]
        [SerializeField] private RectTransform field;
        [SerializeField] private Image[] notes;
        [SerializeField] private Color[] noteColors =
        {
            new Color32(0xFF, 0x9F, 0x68, 0xFF), new Color32(0xA5, 0x8C, 0xFF, 0xFF),
            new Color32(0xFF, 0x9E, 0xC4, 0xFF), new Color32(0xFF, 0xB3, 0x47, 0xFF)
        };

        [Tooltip("點歌時先念歌名再播旋律")]
        [SerializeField] private bool sayTitle = true;
        [Tooltip("歌名念完後停多久才開始旋律")]
        [SerializeField] private float titlePause = 0.25f;
        [Tooltip("一個音符飄多久、往上飄多高（畫面高的比例）、多大（畫面高的比例）")]
        [SerializeField] private float noteLife = 1.2f;
        [SerializeField] private float noteRise = 0.16f;
        [SerializeField] private float noteSize = 0.11f;
        [Tooltip("音符離畫面中線多遠、最低的音冒在多高、最高的音再高多少。全部是畫面高的比例：小熊的大小是跟著畫面高走的，離中線的距離用寬去算的話，寬螢幕上音符會離牠很遠")]
        [SerializeField] private float noteSpread = 0.25f;
        [SerializeField] private float noteBaseY = 0.62f;
        [SerializeField] private float notePitchSpan = 0.18f;
        [Tooltip("畫面卡了一下之後，晚超過這麼多秒的音符與拍子就不補了，免得一次噴一堆")]
        [SerializeField] private float catchUp = 0.25f;

        public event Action HomeRequested;

        private State _state;
        private int _current = -1;
        private SongBook.Song[] _songs;
        private int _nextNote;
        private int _nextBeat;
        private float _startedAt;
        private Coroutine _intro;

        // 音符池：每一格的年齡（< 0 = 沒在用）、冒出來的位置、大小倍率
        private float[] _age;
        private Vector2[] _origin;
        private float[] _big;
        private int _nextSlot;
        private int _side = 1;
        private int _colorIndex;

        private void Awake()
        {
            if (homeButton != null) homeButton.Triggered += () => HomeRequested?.Invoke();
            if (mascotButton != null) mascotButton.onClick.AddListener(OnMascotTapped);

            int count = songButtons != null ? songButtons.Length : 0;
            for (int i = 0; i < count; i++)
            {
                int index = i;
                if (songButtons[i] != null) songButtons[i].onClick.AddListener(() => OnSongTapped(index));
            }

            // 場景裡接的歌要跟 SongBook 一首一首對得上；只改了 SongBook 沒重建場景，這裡就是紅字
            _songs = new SongBook.Song[count];
            bool matches = songIds != null && songIds.Length == count && count == SongBook.All.Length
                           && Length(songPulses) == count && Length(melodies) == count
                           && Length(titlesZh) == count && Length(titlesEn) == count;
            for (int i = 0; i < count; i++)
            {
                int at = songIds != null && i < songIds.Length ? SongBook.IndexOf(songIds[i]) : -1;
                if (at != i) matches = false;
                _songs[i] = at >= 0 ? SongBook.All[at] : null;
            }
            if (!matches) Debug.LogError("[BabyApp] 兒歌頁跟 SongBook 對不上，請重建場景（BabyApp → 3. 重建場景）。");

            int pool = notes != null ? notes.Length : 0;
            _age = new float[pool];
            _origin = new Vector2[pool];
            _big = new float[pool];
            for (int i = 0; i < pool; i++) _age[i] = -1f;
        }

        private static int Length(Array array) => array != null ? array.Length : 0;

        // 這裡不呼叫任何子元件：畫面第一次打開時，子元件的 Awake 還沒跑
        private void OnEnable()
        {
            _state = State.Idle;
            _current = -1;
            _intro = null;
            StartCoroutine(Begin());
        }

        private IEnumerator Begin()
        {
            yield return null;
            yield return new WaitForSecondsRealtime(0.3f);
            // 小孩一進來就點歌的話不要講，免得「來玩吧」蓋過歌名
            if (_state == State.Idle && VoiceService.Instance != null && PromptLibrary.Instance != null)
            {
                VoiceService.Instance.PlaySequence(PromptLibrary.Instance.ComeOn);
            }
        }

        private void OnDisable()
        {
            StopAll();
            // Pulse 停在半途的話縮放會留著，下次進來格子就是歪的
            if (songPulses == null) return;
            foreach (var pulse in songPulses)
            {
                if (pulse != null) pulse.ResetScale();
            }
        }

        // 切到別的 App：歌停掉，回來是待機，不要在背景繼續唱
        private void OnApplicationPause(bool paused)
        {
            if (paused) StopAll();
        }

        private void StopAll()
        {
            StopAllCoroutines();
            _intro = null;
            if (VoiceService.Instance != null)
            {
                VoiceService.Instance.StopSong();
                VoiceService.Instance.StopVoice();
            }
            _state = State.Idle;
            _current = -1;
            HideNotes();
            if (mascot != null) mascot.StopDance();
        }

        // ---------- 點 ----------

        private void OnSongTapped(int index)
        {
            if (index < 0 || _songs == null || index >= _songs.Length || _songs[index] == null) return;

            if (VoiceService.Instance != null) VoiceService.Instance.PlayTap();
            if (songPulses[index] != null) songPulses[index].Play();

            // 正在念這首的歌名或正在播這首：不從頭來，只給反應
            if (_current == index && _state != State.Idle)
            {
                if (mascot != null) mascot.Jump();
                for (int i = 0; i < 3; i++) EmitNote(UnityEngine.Random.value, false);
                return;
            }

            StopAll();
            _current = index;
            _state = State.Intro;
            if (mascot != null) mascot.React(Mascot.Pose.Happy, 1.0f);
            EmitNote(0.3f, false);
            EmitNote(0.7f, false);
            _intro = StartCoroutine(Intro(index));
        }

        private IEnumerator Intro(int index)
        {
            var voice = VoiceService.Instance;
            if (voice == null) yield break;

            if (sayTitle)
            {
                var titles = AppSettings.IsEnglish ? titlesEn : titlesZh;
                voice.PlaySequence(titles[index]);
                yield return null;
                // 語音關著的話這裡馬上回來，直接開始旋律
                yield return VoiceService.WaitForSpeech(titlePause);
            }

            voice.PlaySong(melodies[index]);
            _state = State.Playing;
            _nextNote = 0;
            _nextBeat = 0;
            _startedAt = Time.unscaledTime;
            _intro = null;
        }

        private void OnMascotTapped()
        {
            if (mascot != null) mascot.React(Mascot.Pose.Happy, 0.8f);
            if (_state != State.Playing) return;
            EmitNote(UnityEngine.Random.value, false);
            EmitNote(UnityEngine.Random.value, false);
        }

        // ---------- 跟著旋律 ----------

        private void Update()
        {
            AnimateNotes();
            if (_state != State.Playing) return;

            var voice = VoiceService.Instance;
            var song = _current >= 0 && _current < _songs.Length ? _songs[_current] : null;
            if (voice == null || song == null)
            {
                OnSongEnded();
                return;
            }
            // 剛按下播放的那一瞬間還不算在播，所以留半秒再判斷「播完了」
            if (!voice.IsSongPlaying && Time.unscaledTime - _startedAt > 0.5f)
            {
                OnSongEnded();
                return;
            }

            float t = voice.SongTime;

            while (_nextNote < song.Notes.Length && song.Notes[_nextNote].Time <= t)
            {
                var note = song.Notes[_nextNote];
                _nextNote++;
                if (note.IsRest || t - note.Time > catchUp) continue;
                int span = Mathf.Max(1, song.MaxMidi - song.MinMidi);
                EmitNote((note.Midi - song.MinMidi) / (float)span, note.Beats >= 2f);
            }

            while (_nextBeat < song.TotalBeats && song.BeatTime(_nextBeat) <= t)
            {
                int beat = _nextBeat;
                _nextBeat++;
                if (t - song.BeatTime(beat) > catchUp) continue;
                if (mascot != null)
                {
                    mascot.Bop();
                    // 每一拍都續一下開心臉；每小節第一拍跳一下
                    mascot.React(Mascot.Pose.Happy, song.BeatSeconds * 1.5f, jump: beat % song.BeatsPerBar == 0);
                }
                if (songPulses[_current] != null) songPulses[_current].Play();
            }
        }

        private void OnSongEnded()
        {
            _state = State.Idle;
            _current = -1;
            if (VoiceService.Instance != null) VoiceService.Instance.StopSong();
            if (mascot != null)
            {
                mascot.StopDance();
                mascot.React(Mascot.Pose.Happy, 1.2f);
            }
            // 還在飄的音符讓它自己飄完
        }

        // ---------- 音符 ----------

        /// <summary>冒一個音符。pitch 0～1：越高冒在越上面。左右輪流冒。</summary>
        private void EmitNote(float pitch, bool big)
        {
            if (notes == null || notes.Length == 0 || field == null) return;

            int slot = _nextSlot;
            _nextSlot = (_nextSlot + 1) % notes.Length; // 滿了就重用最舊的那個
            var image = notes[slot];
            if (image == null) return;

            _side = -_side;
            // 水平距離用畫面的高當單位，再換成錨點（寬的比例）
            float aspect = field.rect.width > 1f ? field.rect.height / field.rect.width : 0.5625f;
            float x = 0.5f + _side * (noteSpread + UnityEngine.Random.Range(0f, 0.06f)) * aspect;
            float y = noteBaseY + notePitchSpan * Mathf.Clamp01(pitch);
            _origin[slot] = new Vector2(x, y);
            _big[slot] = big ? 1.2f : 1f;
            _age[slot] = 0f;

            if (noteColors != null && noteColors.Length > 0)
            {
                image.color = noteColors[_colorIndex % noteColors.Length];
                _colorIndex++;
            }
            image.enabled = true;
            PlaceNote(slot);
        }

        private void AnimateNotes()
        {
            if (_age == null) return;
            for (int i = 0; i < _age.Length; i++)
            {
                if (_age[i] < 0f) continue;
                _age[i] += Time.unscaledDeltaTime;
                if (_age[i] >= noteLife)
                {
                    _age[i] = -1f;
                    if (notes[i] != null) notes[i].enabled = false;
                    continue;
                }
                PlaceNote(i);
            }
        }

        // 位置全部用錨點百分比，畫面多大都在同一個相對位置
        private void PlaceNote(int slot)
        {
            var image = notes[slot];
            if (image == null) return;

            float age = _age[slot];
            float p = Mathf.Clamp01(age / Mathf.Max(0.01f, noteLife));
            float rise = 1f - (1f - p) * (1f - p);
            var anchor = new Vector2(
                _origin[slot].x + 0.015f * Mathf.Sin(age * 6f),
                _origin[slot].y + noteRise * rise);

            var rt = image.rectTransform;
            rt.anchorMin = rt.anchorMax = anchor;
            rt.anchoredPosition = Vector2.zero;
            rt.sizeDelta = Vector2.one * (field.rect.height * noteSize * _big[slot]);
            rt.localScale = Vector3.one * Mathf.Clamp01(age / 0.12f);

            var color = image.color;
            color.a = Mathf.Clamp01((noteLife - age) / 0.5f);
            image.color = color;
        }

        private void HideNotes()
        {
            if (_age == null) return;
            for (int i = 0; i < _age.Length; i++)
            {
                _age[i] = -1f;
                if (notes[i] != null) notes[i].enabled = false;
            }
        }
    }
}
