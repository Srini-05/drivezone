import { useState } from 'react';
import { Download, Upload, Trophy, Wallet, Save, Trash2 } from 'lucide-react';
import { Modal } from './Menus.jsx';
import { getVehicle } from '../../services/VehicleService.js';
import { getMap } from '../../services/MapService.js';
import { MISSIONS } from '../../services/MissionService.js';

export function PlayerProfile({ engine, snapshot, onClose }) {
  const [name, setName] = useState(snapshot.player.name);
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { player, level, records } = snapshot;
  const action = (fn) => { try { fn(); setError(''); } catch (reason) { setError(reason.message); } };
  const exportBackup = () => {
    const blob = new Blob([engine.exportSave()], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'drivezone-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Backup exported. Keep this file somewhere safe.');
  };
  return <Modal title={`${player.name}'s garage log.`} eyebrow="PLAYER PROFILE / SAVED ON THIS DEVICE" onClose={onClose} className="wide-modal profile-panel">
    <div className="profile-top"><div className="profile-emblem"><Trophy size={34} /><strong>{level.level}</strong></div><div><h3>{level.name}</h3><p>{player.xp.toLocaleString()} XP {level.level < 7 ? `/ ${level.next.toLocaleString()} XP for next level` : '· Maximum level'}</p><div className="xp-track"><span style={{ width: `${level.progress * 100}%` }} /></div></div><div className="profile-balance"><Wallet size={22} /><strong>{player.balance.toLocaleString()} CR</strong><span>NO REAL-MONEY PAYMENTS</span></div></div>
    <form className="profile-name" onSubmit={(event) => { event.preventDefault(); action(() => { engine.updatePlayerName(name); setMessage('Player name saved.'); }); }}><label htmlFor="player-name">Driver name</label><input id="player-name" value={name} maxLength={24} onChange={(event) => setName(event.target.value)} /><button type="submit"><Save size={15} /> Save</button></form>
    <div className="profile-stat-grid">{[
      ['Distance', `${(records.totalDistance / 1000).toFixed(2)} km`], ['Driving time', `${Math.floor(records.totalTime / 60)} min`],
      ['Jobs completed', player.missionsCompleted], ['Owned vehicles', player.owned.length], ['Total earned', `${player.totalEarnings.toLocaleString()} CR`],
      ['Total spent', `${player.totalSpending.toLocaleString()} CR`], ['Current vehicle', getVehicle(player.selectedVehicle).name], ['Selected map', getMap(player.selectedMap).name],
    ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <div className="profile-columns"><section><h3>Owned vehicles</h3><div className="profile-chips">{player.owned.map((id) => <span key={id}>{getVehicle(id).name}</span>)}</div><h3>Achievements</h3><div className="profile-chips">{player.achievements.length ? player.achievements.map((id) => <span key={id}>{id.replaceAll('-', ' ')}</span>) : <p>Finish a job or challenge to earn your first achievement.</p>}</div><h3>Recent activity</h3><ul className="activity-list">{player.activities.slice(0, 8).map((item, i) => <li key={i}><span>{item.text}</span><small>{new Date(item.time).toLocaleDateString()}</small></li>)}{!player.activities.length && <li>Your story starts with the next drive.</li>}</ul></section>
      <section><h3>Wallet transactions</h3><ul className="transaction-list">{player.transactions.map((transaction) => <li key={transaction.id}><span>{transaction.label}</span><strong className={transaction.amount > 0 ? 'credit' : 'debit'}>{transaction.amount > 0 ? '+' : ''}{transaction.amount.toLocaleString()} CR</strong></li>)}</ul></section>
    </div>
    <section className="save-tools"><h3>Save backup</h3><p>Import replaces the current profile and returns to the main menu. Export first to keep your current progress. Active jobs are checkpointed and can be resumed from the home screen.</p><div><button onClick={() => action(exportBackup)}><Download size={16} /> Export backup</button><label className="file-button"><Upload size={16} /> Import backup<input aria-label="Import backup file" type="file" accept=".json,application/json" onChange={async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        if (file.size > 500_000) throw new Error('Backups must be smaller than 500 KB.');
        engine.importSave(await file.text()); setName(engine.player.name); setError(''); setMessage('Backup imported successfully.');
      } catch (reason) { setError(reason.message); }
      event.target.value = '';
    }} /></label></div>
    <div className="reset-save"><label htmlFor="reset-confirm">Type RESET to permanently clear local progress</label><input id="reset-confirm" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="RESET" /><button disabled={confirm !== 'RESET'} onClick={() => { engine.resetProfile(); setName('Driver'); setConfirm(''); setMessage('Profile reset. Welcome to a new drive.'); }}><Trash2 size={15} /> Reset profile</button></div></section>
    {message && <p className="inline-success" role="status">{message}</p>}{error && <p className="inline-error" role="alert">{error}</p>}
  </Modal>;
}

export function Leaderboard({ snapshot, onClose }) {
  const missionScores = MISSIONS.filter((mission) => snapshot.player.missionBests[mission.id]).sort((a, b) => snapshot.player.missionBests[b.id] - snapshot.player.missionBests[a.id]);
  return <Modal title="Your personal bests." eyebrow="LOCAL LEADERBOARD / THIS DEVICE ONLY" onClose={onClose} className="wide-modal leaderboard-panel">
    <div className="profile-stat-grid"><div><span>Best drive score</span><strong>{snapshot.records.bestScore.toLocaleString()}</strong></div><div><span>Longest drive</span><strong>{(snapshot.records.bestDistance / 1000).toFixed(2)} km</strong></div><div><span>Best parking</span><strong>{snapshot.records.bestParking}%</strong></div><div><span>Highway best</span><strong>{(snapshot.player.challengeBests.highway ?? 0).toLocaleString()}</strong></div></div>
    <h3>Mission records</h3>{missionScores.length ? <ol className="leaderboard-list">{missionScores.map((mission) => <li key={mission.id}><span>{mission.name}</span><strong>{'★'.repeat(snapshot.player.missionBests[mission.id])}</strong></li>)}</ol> : <p className="modal-copy">Complete a mission to post your first record. This is a personal leaderboard, not online rankings.</p>}
  </Modal>;
}
