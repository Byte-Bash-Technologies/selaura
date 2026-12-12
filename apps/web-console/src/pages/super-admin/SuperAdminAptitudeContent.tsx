import React, { useCallback, useEffect, useState } from 'react';
import { aptitudeContentApi } from '../../api/aptitudeContent';
import { iosAlert, iosConfirm } from '../../utils/iosAlerts';

export default function SuperAdminAptitudeContent() {
  const [units, setUnits] = useState<any[]>([]);
  const [unitId, setUnitId] = useState<string>('');
  const [nodes, setNodes] = useState<any[]>([]);
  const [nodeId, setNodeId] = useState<string>('');
  const [cards, setCards] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  // unit form
  const [unitTitle, setUnitTitle] = useState('');
  const [unitSlug, setUnitSlug] = useState('');
  const [unitCategory, setUnitCategory] = useState('Arithmetic');
  const [unitDifficulty, setUnitDifficulty] = useState('beginner');

  // node form
  const [nodeNumber, setNodeNumber] = useState(1);
  const [nodeTitle, setNodeTitle] = useState('');
  const [nodeConcept, setNodeConcept] = useState('');

  // card form
  const [cardType, setCardType] = useState('concept');
  const [cardTitle, setCardTitle] = useState('');
  const [cardBody, setCardBody] = useState('');

  // question form
  const [qType, setQType] = useState('multiple_choice');
  const [qText, setQText] = useState('');
  const [qAnswer, setQAnswer] = useState('');
  const [qOptions, setQOptions] = useState('');
  const [qDifficulty, setQDifficulty] = useState(1);

  const loadUnits = useCallback(async () => {
    setLoading(true);
    try {
      const data = await aptitudeContentApi.listUnits();
      setUnits(data.units ?? []);
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to load units');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUnits(); }, [loadUnits]);

  const loadNodes = useCallback(async (uid: string) => {
    if (!uid) { setNodes([]); return; }
    try {
      const data = await aptitudeContentApi.listNodes(uid);
      setNodes(data.nodes ?? []);
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to load nodes');
    }
  }, []);

  const loadCardsAndQuestions = useCallback(async (nid: string) => {
    if (!nid) { setCards([]); setQuestions([]); return; }
    try {
      const [c, q] = await Promise.all([
        aptitudeContentApi.listCards(nid),
        aptitudeContentApi.listQuestions({ nodeId: nid, limit: 100 }),
      ]);
      setCards(c.cards ?? []);
      setQuestions(q.questions ?? []);
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to load content');
    }
  }, []);

  useEffect(() => { loadNodes(unitId); setNodeId(''); }, [unitId, loadNodes]);
  useEffect(() => { loadCardsAndQuestions(nodeId); }, [nodeId, loadCardsAndQuestions]);

  const createUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitTitle.trim()) return;
    try {
      await aptitudeContentApi.createUnit({
        title: unitTitle.trim(),
        slug: unitSlug.trim() || undefined,
        category: unitCategory,
        difficulty: unitDifficulty,
      });
      setUnitTitle(''); setUnitSlug('');
      await loadUnits();
      setMsg('Unit created');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to create unit');
    }
  };

  const deleteUnit = async (id: string) => {
    if (!await iosConfirm('Delete this unit and all its content?')) return;
    try {
      await aptitudeContentApi.deleteUnit(id);
      if (unitId === id) setUnitId('');
      await loadUnits();
      setMsg('Unit deleted');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to delete unit');
    }
  };

  const createNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitId || !nodeTitle.trim()) return;
    try {
      await aptitudeContentApi.createNode({
        unit_id: unitId,
        node_number: Number(nodeNumber),
        title: nodeTitle.trim(),
        concept: nodeConcept.trim() || undefined,
      });
      setNodeTitle(''); setNodeConcept('');
      await loadNodes(unitId);
      setMsg('Node created');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to create node');
    }
  };

  const deleteNode = async (id: string) => {
    if (!await iosConfirm('Delete this node and its cards/questions?')) return;
    try {
      await aptitudeContentApi.deleteNode(id);
      if (nodeId === id) setNodeId('');
      await loadNodes(unitId);
      setMsg('Node deleted');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to delete node');
    }
  };

  const createCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nodeId || !cardTitle.trim()) return;
    try {
      await aptitudeContentApi.createCard({
        node_id: nodeId,
        card_type: cardType,
        title: cardTitle.trim(),
        body: cardBody.trim() || undefined,
      });
      setCardTitle(''); setCardBody('');
      await loadCardsAndQuestions(nodeId);
      setMsg('Card created');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to create card');
    }
  };

  const deleteCard = async (id: string) => {
    if (!await iosConfirm('Delete this card?')) return;
    try {
      await aptitudeContentApi.deleteCard(id);
      await loadCardsAndQuestions(nodeId);
      setMsg('Card deleted');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to delete card');
    }
  };

  const createQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nodeId || !qText.trim() || !qAnswer.trim()) return;
    try {
      const options = qOptions.trim()
        ? qOptions.split('\n').map((s) => s.trim()).filter(Boolean)
        : undefined;
      await aptitudeContentApi.createQuestion({
        node_id: nodeId,
        question_type: qType,
        question_text: qText.trim(),
        correct_answer: qAnswer.trim(),
        options,
        difficulty_level: Number(qDifficulty),
      });
      setQText(''); setQAnswer(''); setQOptions('');
      await loadCardsAndQuestions(nodeId);
      setMsg('Question created');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to create question');
    }
  };

  const deleteQuestion = async (id: string) => {
    if (!await iosConfirm('Delete this question?')) return;
    try {
      await aptitudeContentApi.deleteQuestion(id);
      await loadCardsAndQuestions(nodeId);
      setMsg('Question deleted');
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to delete question');
    }
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Aptitude Content</h1>
      {msg && <div className="text-sm text-blue-600">{msg}</div>}
      {loading && <div>Loading...</div>}

      {/* Units */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Units</h2>
        <form onSubmit={createUnit} className="flex flex-wrap gap-2 items-end">
          <input className="border rounded px-2 py-1" placeholder="Title" value={unitTitle} onChange={(e) => setUnitTitle(e.target.value)} />
          <input className="border rounded px-2 py-1" placeholder="Slug (optional)" value={unitSlug} onChange={(e) => setUnitSlug(e.target.value)} />
          <select className="border rounded px-2 py-1" value={unitCategory} onChange={(e) => setUnitCategory(e.target.value)}>
            <option>Arithmetic</option><option>Probability</option><option>Logical</option><option>Verbal</option>
          </select>
          <select className="border rounded px-2 py-1" value={unitDifficulty} onChange={(e) => setUnitDifficulty(e.target.value)}>
            <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
          </select>
          <button className="btn-primary px-3 py-1 rounded" type="submit">Add Unit</button>
        </form>
        <div className="space-y-2">
          {units.map((u) => (
            <div key={u.id} className="flex items-center justify-between border rounded p-2">
              <button className={`text-left ${unitId === u.id ? 'font-bold' : ''}`} onClick={() => setUnitId(u.id)}>
                {u.title} ({u.slug}) — {u.category} / {u.difficulty}
              </button>
              <button onClick={() => deleteUnit(u.id)} className="text-red-600 text-sm">Delete</button>
            </div>
          ))}
        </div>
      </section>

      {/* Nodes */}
      {unitId && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Nodes</h2>
          <form onSubmit={createNode} className="flex flex-wrap gap-2 items-end">
            <input type="number" className="border rounded px-2 py-1 w-16" value={nodeNumber} onChange={(e) => setNodeNumber(Number(e.target.value))} />
            <input className="border rounded px-2 py-1" placeholder="Node title" value={nodeTitle} onChange={(e) => setNodeTitle(e.target.value)} />
            <input className="border rounded px-2 py-1" placeholder="Concept (optional)" value={nodeConcept} onChange={(e) => setNodeConcept(e.target.value)} />
            <button className="btn-primary px-3 py-1 rounded" type="submit">Add Node</button>
          </form>
          <div className="space-y-2">
            {nodes.map((n) => (
              <div key={n.id} className="flex items-center justify-between border rounded p-2">
                <button className={`text-left ${nodeId === n.id ? 'font-bold' : ''}`} onClick={() => setNodeId(n.id)}>
                  #{n.node_number} {n.title}
                </button>
                <button onClick={() => deleteNode(n.id)} className="text-red-600 text-sm">Delete</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Cards & Questions */}
      {nodeId && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Cards</h2>
            <form onSubmit={createCard} className="flex flex-col gap-2 mt-2">
              <div className="flex gap-2">
                <select className="border rounded px-2 py-1" value={cardType} onChange={(e) => setCardType(e.target.value)}>
                  <option value="concept">Concept</option><option value="formula">Formula</option><option value="example">Example</option><option value="visual">Visual</option><option value="summary">Summary</option>
                </select>
                <input className="border rounded px-2 py-1 flex-1" placeholder="Card title" value={cardTitle} onChange={(e) => setCardTitle(e.target.value)} />
              </div>
              <textarea className="border rounded px-2 py-1" placeholder="Body (MDX)" rows={3} value={cardBody} onChange={(e) => setCardBody(e.target.value)} />
              <button className="btn-primary px-3 py-1 rounded self-start" type="submit">Add Card</button>
            </form>
            <div className="space-y-1 mt-2">
              {cards.map((c) => (
                <div key={c.id} className="flex items-center justify-between border rounded p-2 text-sm">
                  <span>[{c.card_type}] {c.title}</span>
                  <button onClick={() => deleteCard(c.id)} className="text-red-600">Delete</button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold">Questions</h2>
            <form onSubmit={createQuestion} className="flex flex-col gap-2 mt-2">
              <div className="flex gap-2">
                <select className="border rounded px-2 py-1" value={qType} onChange={(e) => setQType(e.target.value)}>
                  <option value="multiple_choice">Multiple choice</option><option value="fill_in_the_blank">Fill in blank</option><option value="true_false">True/False</option>
                </select>
                <select className="border rounded px-2 py-1" value={qDifficulty} onChange={(e) => setQDifficulty(Number(e.target.value))}>
                  {[1,2,3,4,5].map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <textarea className="border rounded px-2 py-1" placeholder="Question text (MDX)" rows={2} value={qText} onChange={(e) => setQText(e.target.value)} />
              <input className="border rounded px-2 py-1" placeholder="Correct answer" value={qAnswer} onChange={(e) => setQAnswer(e.target.value)} />
              <textarea className="border rounded px-2 py-1" placeholder="Options (one per line, for MCQ)" rows={3} value={qOptions} onChange={(e) => setQOptions(e.target.value)} />
              <button className="btn-primary px-3 py-1 rounded self-start" type="submit">Add Question</button>
            </form>
            <div className="space-y-1 mt-2">
              {questions.map((q) => (
                <div key={q.id} className="flex items-center justify-between border rounded p-2 text-sm">
                  <span>[{q.question_type}] {q.question_text?.slice(0, 60)}</span>
                  <button onClick={() => deleteQuestion(q.id)} className="text-red-600">Delete</button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
