import api from '../api';

export const aptitudeContentApi = {
  // units
  listUnits: async () => (await api.get('/aptitude/admin/units')).data,
  createUnit: async (payload: any) => (await api.post('/aptitude/admin/units', payload)).data,
  updateUnit: async (id: string, payload: any) => (await api.patch(`/aptitude/admin/units/${id}`, payload)).data,
  deleteUnit: async (id: string) => (await api.delete(`/aptitude/admin/units/${id}`)).data,

  // nodes
  listNodes: async (unitId: string) => (await api.get(`/aptitude/admin/units/${unitId}/nodes`)).data,
  createNode: async (payload: any) => (await api.post('/aptitude/admin/nodes', payload)).data,
  updateNode: async (id: string, payload: any) => (await api.patch(`/aptitude/admin/nodes/${id}`, payload)).data,
  deleteNode: async (id: string) => (await api.delete(`/aptitude/admin/nodes/${id}`)).data,

  // cards
  listCards: async (nodeId: string) => (await api.get(`/aptitude/admin/nodes/${nodeId}/cards`)).data,
  createCard: async (payload: any) => (await api.post('/aptitude/admin/cards', payload)).data,
  updateCard: async (id: string, payload: any) => (await api.patch(`/aptitude/admin/cards/${id}`, payload)).data,
  deleteCard: async (id: string) => (await api.delete(`/aptitude/admin/cards/${id}`)).data,

  // questions
  listQuestions: async (params: any) => (await api.get('/aptitude/admin/questions', { params })).data,
  createQuestion: async (payload: any) => (await api.post('/aptitude/admin/questions', payload)).data,
  updateQuestion: async (id: string, payload: any) => (await api.patch(`/aptitude/admin/questions/${id}`, payload)).data,
  deleteQuestion: async (id: string) => (await api.delete(`/aptitude/admin/questions/${id}`)).data,
};
