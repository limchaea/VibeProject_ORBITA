export type Kind = 'todo' | 'event' | 'experience' | 'skill' | 'application' | 'strength' | 'activity'
export type RecordData = {
  done?: boolean; priority?: string; due?: string; applicationId?: number | null
  date?: string; startDate?:string; endDate?:string; time?: string; category?: string; memo?: string; description?: string
  situation?: string; task?: string; action?: string; result?: string; skillIds?: number[]
  projectRole?: string; tools?: string; requiredSkills?: string; preferredSkills?: string
  experienceIds?: number[]; level?: string; company?: string; role?: string; stage?: string
  deadline?: string; interview?: string; applied?: string; url?: string
  employmentType?: string; location?: string; experienceCondition?: string
  responsibilities?: string; technologies?: string; jobDescription?: string
  history?: {stage:string; at?:string; date?:string; created_at?:string}[]
}
export interface RecordInput {kind:Kind;title:string;data:RecordData}
export interface FitSource {requiredSkills:string;preferredSkills:string;sourceHost:string;message:string;checkedAt:string}
export interface JobAnalysis {
  id:string; recordId:number; createdAt:string; model:string; fingerprint:string; job:RecordData & {title:string};
  fit: import('./job-fit').JobFit; analysis: {
    responsibilities:string[]; requiredSkills:string[]; preferredSkills:string[]; technologies:string[];
    conditions:string[]; evaluationStrengths:string[]; keywords:string[]; summary:string;
    relatedExperiences?:string[];
    strengths:string[]; gaps:string[]; strategy:string[]; interviewQuestions:string[];
  }; inputTokens?:number|null; outputTokens?:number|null;
}
export interface RecordItem extends RecordInput {id:number;created_at:string;fitSource?:FitSource}
export interface Profile {
  name:string;roles:string[];purpose:string;education:string;career:string;bio:string
  link:string;goal:string;email:string;isDemo:boolean
}
export interface Workspace {workspaceId?:string;profile:Profile;records:RecordItem[]}
export interface WorkspaceProps extends Workspace {
  save:(item:RecordInput,id?:number)=>Promise<void>
  remove:(id:number)=>Promise<void>
  updateProfile:(patch:Partial<Profile>)=>Promise<void>
}
export type Page = 'home'|'todos'|'calendar'|'career'|'applications'|'strength'|'activity'|'settings'|'notes'|'orbit'
export type Address = {page:Page;tab?:string;id?:number;create?:boolean}
export type Navigate = (page:Page, options?:Omit<Address,'page'>)=>void
export type Editor = {kind:'todo'|'event';item?:RecordItem;date?:string} | null
