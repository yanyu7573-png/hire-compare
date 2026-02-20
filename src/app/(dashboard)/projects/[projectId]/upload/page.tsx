'use client';

import { useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useDropzone } from 'react-dropzone';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, Upload, FileText, CheckCircle, XCircle, Loader2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { usePlanCheck } from '@/hooks/use-plan-check';

interface UploadFile {
  file: File;
  status: 'pending' | 'uploading' | 'parsing' | 'done' | 'error';
  progress: number;
  error?: string;
  candidateId?: string;
}

export default function UploadPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [processing, setProcessing] = useState(false);
  const router = useRouter();
  const supabase = createClient();
  const { remaining, maxQuota, usedCount, canUploadMore, consumeQuota, loading: planLoading } = usePlanCheck();

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map((file) => ({
      file,
      status: 'pending' as const,
      progress: 0,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/msword': ['.doc'],
    },
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  async function processFiles() {
    const pendingFiles = files.filter((f) => f.status === 'pending');
    if (pendingFiles.length > remaining) {
      toast.error(`剩余额度不足`, {
        description: `当前剩余 ${remaining} 次，需要 ${pendingFiles.length} 次。请升级套餐。`,
      });
      return;
    }
    setProcessing(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('请先登录');
      setProcessing(false);
      return;
    }

    for (let i = 0; i < files.length; i++) {
      if (files[i].status !== 'pending') continue;

      updateFileStatus(i, 'uploading', 20);
      const file = files[i].file;

      // Try Storage upload (non-blocking if it fails)
      let filePath = `${user.id}/${projectId}/${Date.now()}_${file.name}`;
      try {
        await supabase.storage.from('resumes').upload(filePath, file);
      } catch {
        // Storage upload is optional, continue with parsing
      }

      updateFileStatus(i, 'uploading', 40);

      // Create candidate record
      const { data: candidate, error: insertError } = await supabase
        .from('candidates')
        .insert({
          project_id: projectId,
          file_name: file.name,
          file_url: filePath,
          file_type: file.type || file.name.split('.').pop() || '',
          status: 'parsing',
        })
        .select()
        .single();

      if (insertError || !candidate) {
        updateFileStatus(i, 'error', 0, insertError?.message || '创建记录失败');
        continue;
      }

      updateFileStatus(i, 'parsing', 60);

      // Parse resume via API (5-minute timeout per file)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5 * 60 * 1000);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('candidateId', candidate.id);
        formData.append('projectId', projectId);

        const res = await fetch('/api/resumes/parse', {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || '解析失败');
        }

        updateFileStatus(i, 'done', 100, undefined, candidate.id);
        await consumeQuota();
        // Brief pause between files to avoid hitting Anthropic rate limits
        if (i < files.length - 1) await new Promise((r) => setTimeout(r, 2000));
      } catch (err: any) {
        const msg = err.name === 'AbortError'
          ? '解析超时，请点击重试'
          : err.message === 'Failed to fetch'
            ? '网络异常，请点击重试'
            : err.message || '解析失败';
        updateFileStatus(i, 'error', 0, msg, candidate.id);
        await supabase
          .from('candidates')
          .update({ status: 'error', error_message: msg })
          .eq('id', candidate.id);
      } finally {
        clearTimeout(timeoutId);
      }
    }

    setProcessing(false);
    const errorCount = files.filter((f) => f.status === 'error').length;
    const successCount = files.filter((f) => f.status === 'done').length;
    if (errorCount > 0) {
      toast.warning(`完成：${successCount} 成功，${errorCount} 失败`, {
        description: '失败的文件可点击「重试」按钮单独重新解析，或前往项目页对 error 状态候选人重试',
        duration: 8000,
      });
    } else {
      toast.success(`全部完成：${successCount} 个文件解析成功`);
    }
  }

  function updateFileStatus(
    index: number,
    status: UploadFile['status'],
    progress: number,
    error?: string,
    candidateId?: string
  ) {
    setFiles((prev) =>
      prev.map((f, i) =>
        i === index ? { ...f, status, progress, error, candidateId: candidateId ?? f.candidateId } : f
      )
    );
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function retryFile(index: number) {
    const f = files[index];
    if (!f || f.status !== 'error') return;
    // Reset to pending and reprocess just this file
    updateFileStatus(index, 'pending', 0, undefined, f.candidateId);
    setProcessing(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setProcessing(false); return; }

    updateFileStatus(index, 'uploading', 40);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5 * 60 * 1000);
    try {
      const formData = new FormData();
      formData.append('file', f.file);
      formData.append('candidateId', f.candidateId!);
      formData.append('projectId', projectId);

      const res = await fetch('/api/resumes/retry', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || '重试失败');
      }

      updateFileStatus(index, 'done', 100, undefined, f.candidateId);
      await consumeQuota();
    } catch (err: any) {
      const msg = err.name === 'AbortError'
        ? '解析超时，请点击重试'
        : err.message === 'Failed to fetch'
          ? '网络异常，请点击重试'
          : err.message || '重试失败';
      updateFileStatus(index, 'error', 0, msg, f.candidateId);
    } finally {
      clearTimeout(timeoutId);
      setProcessing(false);
    }
  }

  const pendingCount = files.filter((f) => f.status === 'pending').length;
  const doneCount = files.filter((f) => f.status === 'done').length;

  return (
    <div className="max-w-3xl">
      <Link
        href={`/projects/${projectId}`}
        className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        返回项目
      </Link>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">上传简历</h1>
        <div className={`text-sm font-medium px-3 py-1 rounded-full ${
          remaining === 0 ? 'bg-red-50 text-red-600' :
          remaining <= 3 ? 'bg-orange-50 text-orange-600' :
          'bg-blue-50 text-blue-600'
        }`}>
          剩余额度：{remaining}
        </div>
      </div>

      {!canUploadMore && (
        <Card className="mb-6 border-red-200 bg-red-50">
          <CardContent className="pt-4 flex items-center gap-3">
            <Lock className="h-5 w-5 text-red-500 shrink-0" />
            <div>
              <p className="font-medium text-red-700">额度已用完</p>
              <p className="text-sm text-red-600">
                额度已用完。
                <Link href="/billing" className="underline ml-1">升级套餐或购买额度包</Link>以继续使用。
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dropzone */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors ${
              isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="h-10 w-10 text-blue-300 mx-auto mb-3" />
            {isDragActive ? (
              <p className="text-blue-600">松开以上传文件...</p>
            ) : (
              <>
                <p className="text-gray-600 mb-1">拖拽文件到此处，或点击选择文件</p>
                <p className="text-sm text-gray-400">支持 PDF、Word (.docx) 格式，最大 10MB</p>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* File List */}
      {files.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">
              文件列表 ({doneCount}/{files.length} 完成)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {files.map((f, i) => (
              <div key={`${f.file.name}-${f.file.size}-${f.file.lastModified}`} className="flex items-center gap-3 p-3 rounded-lg border">
                <FileText className="h-5 w-5 text-gray-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{f.file.name}</p>
                  <p className="text-xs text-gray-400">
                    {(f.file.size / 1024).toFixed(0)} KB
                  </p>
                  {f.status !== 'pending' && f.status !== 'done' && f.status !== 'error' && (
                    <Progress value={f.progress} className="mt-1 h-1" />
                  )}
                  {f.error && <p className="text-xs text-red-500 mt-1">{f.error}</p>}
                </div>
                <div className="shrink-0 flex items-center gap-2">
                  {f.status === 'done' && <CheckCircle className="h-5 w-5 text-green-500" />}
                  {f.status === 'error' && (
                    <>
                      <XCircle className="h-5 w-5 text-red-500" />
                      {f.candidateId && (
                        <button
                          onClick={() => retryFile(i)}
                          disabled={processing}
                          className="text-xs text-blue-500 hover:text-blue-700 font-medium disabled:opacity-40"
                        >
                          重试
                        </button>
                      )}
                    </>
                  )}
                  {(f.status === 'uploading' || f.status === 'parsing') && (
                    <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                  )}
                  {f.status === 'pending' && (
                    <button
                      onClick={() => removeFile(i)}
                      className="text-gray-400 hover:text-red-500 text-sm"
                    >
                      移除
                    </button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        {pendingCount > 0 && (
          <Button onClick={processFiles} disabled={processing}>
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                处理中...
              </>
            ) : (
              `开始处理 (${pendingCount} 个文件)`
            )}
          </Button>
        )}
        {doneCount > 0 && (
          <Button variant="outline" onClick={() => router.push(`/projects/${projectId}`)}>
            返回项目查看结果
          </Button>
        )}
      </div>
    </div>
  );
}
