# Integração NUI unificada

O resource expõe uma função por minigame, tanto como export client quanto como callback:

```lua
exports.minigames:Device(30000)
exports.minigames:Taskbar(3, 2000)
exports.minigames:LetterGame(60000, 5)
exports.minigames:StickGame(10, 30000, 1.5)

lib.callback.await("minigames:Device", source, 30000)
lib.callback.await("minigames:Taskbar", source, 3, 2000)
lib.callback.await("minigames:LetterGame", source, 60000, 5)
lib.callback.await("minigames:StickGame", source, 10, 30000, 1.5)
```

Para `Taskbar`, a repetição de `Amount` rodadas acontece dentro do client de `minigames`.

A interface aceita as ações abaixo em `SendNUIMessage`:

| Action | Payload |
| --- | --- |
| `StickGame` | `{ Title, Description, Points, Duration, Speed }` (`Duration` em milissegundos) |
| `Taskbar` | `{ Title, Description, Duration, Amount }` (`Duration` por rodada em milissegundos) |
| `LetterGame` | `{ Title, Description, Duration, Speed }` (`Duration` em milissegundos) |
| `Device` | `{ Title, Description, Duration, Amount }` (`Duration` por rodada em milissegundos) |
| `Audition` | `{ Title, Description, Level, Rounds, Duration }` (`Duration` por rodada em milissegundos) |
| `CodeCrack` | `{ Title, Description, Code, Length, Attempts, Duration }` (`Duration` em milissegundos) |
| `WordCrack` | `{ Title, Description, Word, Attempts, Duration }` (`Duration` em milissegundos) |
| `LockForce` | `{ Title, Description, Presses, Duration, Decay }` (`Duration` em milissegundos) |
| `Close` | fecha qualquer minigame ativo sem emitir resultado |

Exemplo:

```lua
SendNUIMessage({
  Action = "StickGame",
  Payload = {
    Title = "Jogo das Hastes",
    Description = "Conclua o jogo",
    Points = 6,
    Duration = 60000,
    Speed = 1.5
  }
})
```

Exemplo do Taskbar:

```lua
SendNUIMessage({
  Action = "Taskbar",
  Payload = {
    Title = "Precisão",
    Description = "Pressione o número na área destacada",
    Duration = 4000, -- tempo de cada rodada em milissegundos
    Amount = 3    -- acertos necessários
  }
})
```

Exemplo do minigame Audition:

```lua
SendNUIMessage({
  Action = "Audition",
  Payload = {
    Title = "Arrombamento de Fechadura",
    Description = "Pressione as setas na ordem exibida antes que o tempo acabe",
    Level = 10,      -- quantidade inicial de setas (1–12)
    Rounds = 3,      -- total de rodadas (1–10)
    Duration = 8000  -- tempo por rodada em milissegundos (1500–15000)
  }
})
```

Exemplos dos jogos de quebra:

```lua
SendNUIMessage({
  Action = "CodeCrack",
  Payload = {
    Length = 4,
    Attempts = 6,
    Duration = 60000
  }
})

SendNUIMessage({
  Action = "WordCrack",
  Payload = {
    Attempts = 6,
    Duration = 120000
  }
})
```

Exemplo de força:

```lua
SendNUIMessage({
  Action = "LockForce",
  Payload = {
    Title = "Forçando a Fechadura",
    Presses = 24, -- força necessária
    Duration = 10000,
    Decay = 7     -- porcentagem perdida por segundo
  }
})
```

`Code` e `Word` são opcionais. Sem `Code`, o jogo gera um código numérico
aleatório com o tamanho definido em `Length`. Sem `Word`, o jogo sorteia uma
das 1.637 soluções de cinco letras bundladas em `src/data/wordList.js`.
`Attempts` configura de 1 a 10 tentativas (padrão: 6). `Duration` configura o
tempo total em milissegundos, de 10000 a 300000 (padrão: 60000 no
`CodeCrack` e 120000 no `WordCrack`).

Todos os jogos respondem aos callbacks `Success` e `Failure` do resource `minigames`. O corpo contém `Game` com o nome do jogo.

Na interface NUI, todos os jogos aceitam `Title`, `Description` e `Duration`
no objeto `Payload`. `Duration` é sempre medida em milissegundos. `Close` fecha o
jogo sem resultado; `Escape` encerra com `Failure`. Os callbacks seguem:

```lua
{
  Game = "NomeDoJogo",
  Payload = {
    -- dados específicos e tempo restante
  }
}
```

Os payloads numéricos legados de `Device` e `Taskbar` também são interpretados
em milissegundos.

```lua
RegisterNUICallback("Success", function(data, cb)
  local game = data.Game
  -- Resolva aqui a execução pendente de `game`.
  cb({})
end)

RegisterNUICallback("Failure", function(data, cb)
  local game = data.Game
  -- Rejeite/cancele aqui a execução pendente de `game`.
  cb({})
end)
```

O resource deve iniciar somente um minigame por vez e controlar foco/promessa no Lua, como já ocorria nos resources separados.
