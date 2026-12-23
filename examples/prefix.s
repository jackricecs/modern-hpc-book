.intel_syntax noprefix
.text
.globl complete_prefix
.seh_proc complete_prefix
complete_prefix:
    push rbx
    .seh_pushreg rbx
    push rsi
    .seh_pushreg rsi
    push rdi
    .seh_pushreg rdi
    sub rsp, 32
    .seh_stackalloc 32
    .seh_endprologue
    mov rsi, rcx
    mov rdi, rdx
    xor ebx, ebx
.Lrecord:
    mov rcx, rsi
    mov rdx, rdi
    call find_lf
    cmp rax, rdi
    jae .Lfinish
    inc rax
    add rbx, rax
    add rsi, rax
    sub rdi, rax
    jmp .Lrecord
.Lfinish:
    mov rax, rbx
    add rsp, 32
    pop rdi
    pop rsi
    pop rbx
    ret
.seh_endproc
