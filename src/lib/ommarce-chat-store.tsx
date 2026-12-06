import { useState, type ReactNode } from 'react';
import type { UIMessage } from 'ai';
import { ChatContext, type ChatSection, type OmmarceThread } from './ommarce-chat-context';

export function OmmarceChatProvider({children}:{children:ReactNode}) {
 const [threads,setThreads] = useState<OmmarceThread[]>([]);
 const createThread = (section:ChatSection) => {
  const id = crypto.randomUUID();
  setThreads(all=>[{id,section,title:'New conversation',messages:[]},...all]);
  return id;
 };
 const addMessage = (id:string,message:UIMessage) => setThreads(all=>all.map(thread=>thread.id===id?{
  ...thread,
  title: thread.title==='New conversation' && message.role==='user' ? (message.parts.filter(part=>part.type==='text').map(part=>part.text).join(' ').slice(0,48)||'New conversation') : thread.title,
  messages:[...thread.messages,message]
 }:thread));
 const deleteThread = (id:string) => setThreads(all=>all.filter(thread=>thread.id!==id));
 return <ChatContext.Provider value={{threads,createThread,addMessage,deleteThread}}>{children}</ChatContext.Provider>;
}