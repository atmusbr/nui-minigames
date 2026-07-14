# Integração NUI unificada

A interface aceita as ações abaixo em `SendNUIMessage`:

| Action | Payload |
| --- | --- |
| `Hammer` | duração em milissegundos |
| `Sewing` | duração em milissegundos |
| `Stickgame` | `{ Title, Description, Points, Duration, Speed }` (`Duration` em segundos) |
| `Taskbar` | velocidade/duração do ciclo em milissegundos |
| `Lettergame` | `{ Title, Description, Duration, Speed }` (`Duration` em segundos) |
| `Device` | duração em segundos |
| `Close` | fecha `Lettergame` ou `Device` sem emitir resultado |

Exemplo:

```lua
SendNUIMessage({
  Action = "Stickgame",
  Payload = {
    Title = "Jogo das Hastes",
    Description = "Conclua o jogo",
    Points = 6,
    Duration = 60,
    Speed = 1.5
  }
})
```

Todos os jogos respondem aos callbacks `Success` e `Failure` do resource `minigames`. O corpo contém `Game` com o nome do jogo. `Hammer` e `Sewing` também reservam `Payload` para dados específicos do resultado.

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
